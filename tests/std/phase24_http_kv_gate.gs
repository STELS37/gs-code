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
//   s[7944..8151] : Per-check PASS(1)/FAIL(0) flags for checks 1..208
//   s[5800..6099] : MP-KV5 tombstone compaction & trailer-smuggling scratch
//   s[5600..5799] : MP-KV4 compacted WAL & chunked-smuggling scratch
//   s[5200..5263] : MP-KV3 rev9 payload & migration checksum scratch
//   s[5000..5015] : MP-KV2 E2E HTTP->KV->WAL router response state
//   magic = 0x50323447 ("P24G") = 1345467463, abi_ver = 1
//
// Pure-GS linear-branchless canon (avoids bootstrap/stages eager ternary eval):
//   - Gate writes with kw_cwr / kw_cwr_from / kw_cadd instead of mutating `? :` branches
//   - Pass mutating call results once to a single-use `*_done(a)` helper
import "std/http_core.gs"
import "std/kv_wal_core.gs"

/// Store a 32-bit value at offset using four little-endian byte writes.
fn p24_p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  he_wr(he_wr(he_wr(he_wr(s, i, a), i + 1, b), i + 2, c), i + 3, d);

/// Record one gate check pass/fail outcome into the result summary counters.
fn rec(s:ints, id:int, ok:int) -> ints =
  let s1 = he_wr(s, 7944 + id - 1, ok) in
  ok == 0 ? he_wr(s1, 7939, id) : s1;

// ---------------------------------------------------------------------------
// HTTP/1.1 Checks (1..16)
// ---------------------------------------------------------------------------
// 1: GET /a HTTP/1.1\r\nHost: x\r\n\r\n (28B)
/// Execute phase24 HTTP/KV contract check c01.
fn c01(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 97, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 49, 46, 49, 13), 16, 10, 72, 111, 115), 20, 116, 58, 32, 120) in
  let a = http1_parse(p24_p4(s2, 24, 13, 10, 13, 10), 0, 28) in
  rec(a, 1, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 0 && he_rd(a, 1027) == 1 &&
             he_rd(a, 1029) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 28) ? 1 : 0);

// 2: POST / HTTP/1.1\r\nContent-Length: 42\r\n\r\n (39B)
/// Execute phase24 HTTP/KV contract check c02.
fn c02(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 49, 46, 49, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 52, 50, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s3, 36, 10), 37, 13), 38, 10), 0, 39) in
  rec(a, 2, (he_rd(a, 1024) == 1 && he_rd(a, 1030) == 1 && he_rd(a, 1032) == 42) ? 1 : 0);

// 3: POST / HTTP/1.1\r\nTransfer-Encoding: chunked\r\n\r\n (48B)
/// Execute phase24 HTTP/KV contract check c03.
fn c03(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 49, 46, 49, 13), 16, 10, 84, 114, 97), 20, 110, 115, 102, 101) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 114, 45, 69, 110), 28, 99, 111, 100, 105), 32, 110, 103, 58, 32) in
  let s4 = p24_p4(p24_p4(s3, 36, 99, 104, 117, 110), 40, 107, 101, 100, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s4, 44, 10), 45, 13), 46, 10), 0, 47) in
  rec(a, 3, (he_rd(a, 1024) == 1 && he_rd(a, 1031) == 1) ? 1 : 0);

// 4: HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\n (38B)
/// Execute phase24 HTTP/KV contract check c04.
fn c04(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 49), 8, 32, 50, 48, 48) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 32, 79, 75, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 53, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s3, 36, 13), 37, 10), 0, 38) in
  rec(a, 4, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 1 && he_rd(a, 1028) == 200 && he_rd(a, 1032) == 5) ? 1 : 0);

// 5: HTTP/1.0 404 Not Found\r\n\r\n (26B) -> keepalive=0
/// Execute phase24 HTTP/KV contract check c05.
fn c05(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 48), 8, 32, 52, 48, 52) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 32, 78, 111, 116), 16, 32, 70, 111, 117), 20, 110, 100, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s2, 24, 13), 25, 10), 0, 26) in
  rec(a, 5, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 1 && he_rd(a, 1027) == 0 && he_rd(a, 1028) == 404 && he_rd(a, 1034) == 0) ? 1 : 0);

// 6: Connection: close overrides HTTP/1.1 keep-alive (38B)
/// Execute phase24 HTTP/KV contract check c06.
fn c06(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 46, 49, 13, 10), 16, 67, 111, 110, 110), 20, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 111, 110, 58, 32), 28, 99, 108, 111, 115), 32, 101, 13, 10, 13) in
  let a = http1_parse(he_wr(s3, 36, 10), 0, 37) in
  rec(a, 6, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 0) ? 1 : 0);

// 7: HTTP/1.0 with Connection: keep-alive -> keepalive=1 (44B)
/// Execute phase24 HTTP/KV contract check c07.
fn c07(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 46, 48, 13, 10), 16, 67, 111, 110, 110), 20, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 111, 110, 58, 32), 28, 107, 101, 101, 112), 32, 45, 97, 108, 105) in
  let s4 = p24_p4(p24_p4(s3, 36, 118, 101, 13, 10), 40, 13, 10, 0, 0) in
  let a = http1_parse(s4, 0, 42) in
  rec(a, 7, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1) ? 1 : 0);

// 8: Upgrade: websocket -> is_ws_upgrade=1 (38B)
/// Execute phase24 HTTP/KV contract check c08.
fn c08(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 46, 49, 13, 10), 16, 85, 112, 103, 114), 20, 97, 100, 101, 58) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 32, 119, 101, 98), 28, 115, 111, 99, 107), 32, 101, 116, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s3, 36, 13), 37, 10), 0, 38) in
  rec(a, 8, (he_rd(a, 1024) == 1 && he_rd(a, 1035) == 1) ? 1 : 0);

// 9: CL + TE framing conflict (RFC 9112 §6.3 smuggling guard) -> err=-3
/// Execute phase24 HTTP/KV contract check c09.
fn c09(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 49, 46, 49, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 53, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 36, 84, 114, 97, 110), 40, 115, 102, 101, 114), 44, 45, 69, 110, 99) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 48, 111, 100, 105, 110), 52, 103, 58, 32, 99), 56, 104, 117, 110, 107) in
  let a = http1_parse(p24_p4(he_wr(he_wr(s5, 60, 101), 61, 100), 62, 13, 10, 13, 10), 0, 66) in
  rec(a, 9, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -3) ? 1 : 0);

// 10: Bad HTTP version (HTTP/1.9) -> err=-2
/// Execute phase24 HTTP/KV contract check c10.
fn c10(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let a = http1_parse(p24_p4(s1, 12, 46, 57, 13, 10), 0, 16) in
  rec(a, 10, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -2) ? 1 : 0);

// 11: Bad status code (HTTP/1.1 999 X\r\n\r\n) -> err=-7
/// Execute phase24 HTTP/KV contract check c11.
fn c11(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 49), 8, 32, 57, 57, 57) in
  let a = http1_parse(p24_p4(he_wr(he_wr(s1, 12, 32), 13, 88), 14, 13, 10, 13, 10), 0, 18) in
  rec(a, 11, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -7) ? 1 : 0);

// 12: Non-digit Content-Length: abc -> err=-6
/// Execute phase24 HTTP/KV contract check c12.
fn c12(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 46, 49, 13, 10), 16, 67, 111, 110, 116), 20, 101, 110, 116, 45) in
  let s3 = p24_p4(p24_p4(s2, 24, 76, 101, 110, 103), 28, 116, 104, 58, 32) in
  let a = http1_parse(p24_p4(he_wr(he_wr(he_wr(s3, 32, 97), 33, 98), 34, 99), 35, 13, 10, 13, 10), 0, 39) in
  rec(a, 12, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -6) ? 1 : 0);

// 13: Header missing colon -> err=-4
/// Execute phase24 HTTP/KV contract check c13.
fn c13(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(s1, 12, 46, 49, 13, 10), 16, 66, 65, 68, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s2, 20, 10), 21, 13), 22, 10), 0, 23) in
  rec(a, 13, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -4) ? 1 : 0);

// 14: Incomplete request (no \r\n) -> err=-8
/// Execute phase24 HTTP/KV contract check c14.
fn c14(s:ints) -> ints =
  let s1 = p24_p4(s, 0, 71, 69, 84, 32) in
  let a = http1_parse(s1, 0, 4) in
  rec(a, 14, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -8) ? 1 : 0);

// 15: Empty input -> err=-8
/// Execute phase24 HTTP/KV contract check c15.
fn c15(s:ints) -> ints =
  let a = http1_parse(s, 0, 0) in
  rec(a, 15, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -8) ? 1 : 0);

// 16: Bad header value control char (NUL) -> err=-4
/// Execute phase24 HTTP/KV contract check c16.
fn c16(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(s1, 12, 46, 49, 13, 10), 16, 88, 58, 32, 0) in
  let a = http1_parse(p24_p4(s2, 20, 13, 10, 13, 10), 0, 24) in
  rec(a, 16, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -4) ? 1 : 0);

// ---------------------------------------------------------------------------
// WebSocket Checks (17..24)
// ---------------------------------------------------------------------------
// 17+18: Masked text frame "Hi" (key 0x37,0xFA,0x21,0x3D) -> unmask & roundtrip encode
/// Execute phase24 contract checks c17..c18.
fn c17_18(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 129, 130, 55, 250), 4, 33, 61, 72 ^ 55, 105 ^ 250) in
  let a = ws_decode_frame(s1, 0, 8, 512) in
  let ok17 = (he_rd(a, 1056) == 1 && he_rd(a, 1058) == 1 && he_rd(a, 1060) == 1 &&
              he_rd(a, 1061) == 1 && he_rd(a, 1062) == 2 && he_rb(a, 512) == 72 && he_rb(a, 513) == 105) ? 1 : 0 in
  let b = ws_encode_frame(rec(a, 17, ok17), 1, 1, 512, 2, 540) in
  let ok18 = (he_rd(b, 1056) == 1 && he_rd(b, 1064) == 4 && he_rb(b, 540) == 129 &&
              he_rb(b, 541) == 2 && he_rb(b, 542) == 72 && he_rb(b, 543) == 105) ? 1 : 0 in
  rec(b, 18, ok18);

// 19: Unmasked binary frame len=126 (ext 16-bit) -> hdr_len=4, total=130
/// Execute phase24 HTTP/KV contract check c19.
fn c19(s:ints) -> ints =
  let s1 = p24_p4(s, 0, 130, 126, 0, 126) in
  let a = ws_decode_frame(s1, 0, 130, -1) in
  rec(a, 19, (he_rd(a, 1056) == 1 && he_rd(a, 1060) == 2 && he_rd(a, 1062) == 126 && he_rd(a, 1063) == 4 && he_rd(a, 1064) == 130) ? 1 : 0);

// 20: Truncated WS frame (<2B) -> err=-1
/// Execute phase24 HTTP/KV contract check c20.
fn c20(s:ints) -> ints =
  let a = ws_decode_frame(he_wr(s, 0, 129), 0, 1, -1) in
  rec(a, 20, (he_rd(a, 1056) == 0 && he_rd(a, 1057) == -1) ? 1 : 0);

// 21: Non-zero RSV bits -> reject (ok=0)
/// Execute phase24 HTTP/KV contract check c21.
fn c21(s:ints) -> ints =
  let a = ws_decode_frame(he_wr(he_wr(s, 0, 193), 1, 0), 0, 2, -1) in
  rec(a, 21, he_rd(a, 1056) == 0 ? 1 : 0);

// 22: Fragmented Ping control frame (FIN=0, op=9) -> reject
/// Execute phase24 HTTP/KV contract check c22.
fn c22(s:ints) -> ints =
  let a = ws_decode_frame(he_wr(he_wr(s, 0, 9), 1, 0), 0, 2, -1) in
  rec(a, 22, he_rd(a, 1056) == 0 ? 1 : 0);

// 23: Control frame len=126 (>125) -> reject
/// Execute phase24 HTTP/KV contract check c23.
fn c23(s:ints) -> ints =
  let a = ws_decode_frame(p24_p4(s, 0, 137, 126, 0, 126), 0, 130, -1) in
  rec(a, 23, he_rd(a, 1056) == 0 ? 1 : 0);

// 24: 64-bit extended length (len7=127) -> err=-4
/// Execute phase24 HTTP/KV contract check c24.
fn c24(s:ints) -> ints =
  let a = ws_decode_frame(he_wr(he_wr(s, 0, 130), 1, 127), 0, 10, -1) in
  rec(a, 24, (he_rd(a, 1056) == 0 && he_rd(a, 1057) == -4) ? 1 : 0);

// ---------------------------------------------------------------------------
// HTTP/2 9-Byte Frame Header Checks (25..32)
// ---------------------------------------------------------------------------
// 25: Valid DATA frame (len=16, type=0, flags=1, sid=3)
/// Execute phase24 HTTP/KV contract check c25.
fn c25(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 0, 0, 16, 0), 4, 1, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 3), 0, 9, 16384) in
  rec(a, 25, (he_rd(a, 1080) == 1 && he_rd(a, 1082) == 16 && he_rd(a, 1083) == 0 &&
              he_rd(a, 1084) == 1 && he_rd(a, 1085) == 3 && he_rd(a, 1086) == 0) ? 1 : 0);

// 26: Valid SETTINGS frame (len=6, type=4, flags=0, sid=0)
/// Execute phase24 HTTP/KV contract check c26.
fn c26(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 0, 0, 6, 4), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 0), 0, 9, 16384) in
  rec(a, 26, (he_rd(a, 1080) == 1 && he_rd(a, 1082) == 6 && he_rd(a, 1083) == 4 && he_rd(a, 1085) == 0) ? 1 : 0);

// 27: Encode + decode roundtrip (HEADERS len=258, type=1, flags=5, sid=7)
/// Execute phase24 HTTP/KV contract check c27.
fn c27(s:ints) -> ints =
  let a = h2_encode_header(s, 560, 258, 1 | (5 << 8), 7, 16384) in
  let b = h2_decode_header(a, 560, 9, 16384) in
  rec(b, 27, (he_rd(b, 1080) == 1 && he_rd(b, 1082) == 258 && he_rd(b, 1083) == 1 &&
              he_rd(b, 1084) == 5 && he_rd(b, 1085) == 7) ? 1 : 0);

// 28: Truncated H2 header (<9B) -> err=-1
/// Execute phase24 HTTP/KV contract check c28.
fn c28(s:ints) -> ints =
  let a = h2_decode_header(s, 0, 8, 16384) in
  rec(a, 28, (he_rd(a, 1080) == 0 && he_rd(a, 1081) == -1) ? 1 : 0);

// 29: Reserved bit set on stream_id -> err=-6
/// Execute phase24 HTTP/KV contract check c29.
fn c29(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 0, 0, 0, 0), 4, 0, 128, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 29, (he_rd(a, 1080) == 0 && he_rd(a, 1081) == -6) ? 1 : 0);

// 30: Frame length > max_frame (16385 > 16384) -> reject
/// Execute phase24 HTTP/KV contract check c30.
fn c30(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 0, 64, 1, 0), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 30, he_rd(a, 1080) == 0 ? 1 : 0);

// 31: DATA frame on stream 0 -> reject
/// Execute phase24 HTTP/KV contract check c31.
fn c31(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 0, 0, 4, 0), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 0), 0, 9, 16384) in
  rec(a, 31, he_rd(a, 1080) == 0 ? 1 : 0);

// 32: SETTINGS frame on non-zero stream -> reject
/// Execute phase24 HTTP/KV contract check c32.
fn c32(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 0, 0, 6, 4), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 32, he_rd(a, 1080) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// CRC-32C KAT + Append-Only WAL Checks (33..44)
// ---------------------------------------------------------------------------
// 33: CRC-32C KAT "123456789" -> 0xE3069283 (lo16=0x9283, hi16=0xE306)
/// Execute phase24 HTTP/KV contract check c33.
fn c33(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 49, 50, 51, 52), 4, 53, 54, 55, 56) in
  let a = wal_crc32c(he_wr(s1, 8, 57), 0, 9, 1134, 1135) in
  rec(a, 33, (he_rd(a, 1134) == (std_crc32c_kat_123456789() & 65535) &&
              he_rd(a, 1135) == ((std_crc32c_kat_123456789() >> 16) & 65535)) ? 1 : 0);

/// Seed the WAL/KV test buffer with baseline frames and entries.
fn seed_wal_kv(s:ints) -> ints =
  let s1 = p24_p4(s, 3072, 107, 49, 118, 49) in
  let s2 = p24_p4(s1, 3076, 107, 50, 118, 97) in
  he_wr(s2, 3080, 108);

// 34..37: Append 4 WAL records into s[2048..] (total = 107B)
/// Execute phase24 contract checks c34..c37.
fn c34_37(s:ints) -> ints =
  let s0 = seed_wal_kv(s) in
  let s1 = wal_append_record(s0, ((2048) & 4294967295) | (((256) & 4294967295) << 32), ((1) & 4294967295) | (((1) & 4294967295) << 32), 1, ((3072) & 4294967295) | (((2) & 4294967295) << 32), ((3074) & 4294967295) | (((2) & 4294967295) << 32)) in
  let s1r = rec(s1, 34, he_rd(s1, 1133) == 28 ? 1 : 0) in
  let s2 = wal_append_record(s1r, ((2076) & 4294967295) | (((228) & 4294967295) << 32), ((1) & 4294967295) | (((1) & 4294967295) << 32), 2, ((3076) & 4294967295) | (((2) & 4294967295) << 32), ((3078) & 4294967295) | (((3) & 4294967295) << 32)) in
  let s2r = rec(s2, 35, he_rd(s2, 1133) == 29 ? 1 : 0) in
  let s3 = wal_append_record(s2r, ((2105) & 4294967295) | (((199) & 4294967295) << 32), ((2) & 4294967295) | (((1) & 4294967295) << 32), 3, ((3072) & 4294967295) | (((2) & 4294967295) << 32), ((3074) & 4294967295) | (((0) & 4294967295) << 32)) in
  let s3r = rec(s3, 36, he_rd(s3, 1133) == 26 ? 1 : 0) in
  let s4 = wal_append_record(s3r, ((2131) & 4294967295) | (((173) & 4294967295) << 32), ((3) & 4294967295) | (((2) & 4294967295) << 32), 1, ((3072) & 4294967295) | (((0) & 4294967295) << 32), ((3074) & 4294967295) | (((0) & 4294967295) << 32)) in
  rec(s4, 37, he_rd(s4, 1133) == 24 ? 1 : 0);

// 38: Recover all 4 clean records (107B)
/// Execute phase24 HTTP/KV contract check c38.
fn c38(s:ints) -> ints =
  let a = wal_recover_scan(s, 2048, 107, 16) in
  rec(a, 38, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 4 &&
              he_rd(a, 1123) == 107 && he_rd(a, 1124) == 2 && he_rd(a, 1125) == 1 &&
              he_rd(a, 1126) == 2 && he_rd(a, 1127) == 1 && he_rd(a, 1128) == 1 &&
              he_rd(a, 1129) == 0) ? 1 : 0);

// 39: Empty WAL recovery
/// Execute phase24 HTTP/KV contract check c39.
fn c39(s:ints) -> ints =
  let a = wal_recover_scan(s, 2048, 0, 16) in
  rec(a, 39, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 0 && he_rd(a, 1123) == 0) ? 1 : 0);

// 40: Torn tail (append 10 partial bytes after 107B -> buf_len=117)
/// Execute phase24 HTTP/KV contract check c40.
fn c40(s:ints) -> ints =
  let s1 = p24_p4(s, 2155, 49, 76, 65, 87) in
  let a = wal_recover_scan(s1, 2048, 117, 16) in
  rec(a, 40, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == -7 && he_rd(a, 1122) == 4 &&
              he_rd(a, 1123) == 107 && he_rd(a, 1129) == 1) ? 1 : 0);

// 41: Corrupt CRC on record 1 -> ok=0, stop_err=-5 (strict single-use helper)
/// Finalize and record assertion result for check c41.
fn c41_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -5 && he_rd(a, 1122) == 0) ? 1 : 0 in
  rec(he_wr(a, 2068, old_b), 41, ok);

/// Execute phase24 HTTP/KV contract check c41.
fn c41(s:ints) -> ints =
  let old_b = he_rb(s, 2068) in
  c41_done(wal_recover_scan(he_wr(s, 2068, old_b ^ 1), 2048, 107, 16), old_b);

// 42: Bad magic on record 1 -> ok=0, stop_err=-1 (strict single-use helper)
/// Finalize and record assertion result for check c42.
fn c42_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -1) ? 1 : 0 in
  rec(he_wr(a, 2048, old_b), 42, ok);

/// Execute phase24 HTTP/KV contract check c42.
fn c42(s:ints) -> ints =
  let old_b = he_rb(s, 2048) in
  c42_done(wal_recover_scan(he_wr(s, 2048, 0), 2048, 107, 16), old_b);

// 43: Non-monotonic seq (append e=1,seq=2 then e=1,seq=2 into s[2200..]) -> ok=0, stop_err=-2
/// Execute phase24 HTTP/KV contract check c43.
fn c43(s:ints) -> ints =
  let s1 = wal_append_record(s, ((2200) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((1) & 4294967295) << 32), 2, ((3072) & 4294967295) | (((2) & 4294967295) << 32), ((3074) & 4294967295) | (((2) & 4294967295) << 32)) in
  let s2 = wal_append_record(s1, ((2228) & 4294967295) | (((100) & 4294967295) << 32), ((1) & 4294967295) | (((1) & 4294967295) << 32), 2, ((3072) & 4294967295) | (((2) & 4294967295) << 32), ((3074) & 4294967295) | (((2) & 4294967295) << 32)) in
  let a = wal_recover_scan(s2, 2200, 56, 8) in
  rec(a, 43, (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -2 && he_rd(a, 1122) == 1 && he_rd(a, 1123) == 28) ? 1 : 0);

// 44: Buffer too small for append -> out_written == -1
/// Execute phase24 HTTP/KV contract check c44.
fn c44(s:ints) -> ints =
  let a = wal_append_record(s, ((2400) & 4294967295) | (((20) & 4294967295) << 32), ((1) & 4294967295) | (((1) & 4294967295) << 32), 1, ((3072) & 4294967295) | (((2) & 4294967295) << 32), ((3074) & 4294967295) | (((2) & 4294967295) << 32)) in
  rec(a, 44, he_rd(a, 1133) == -1 ? 1 : 0);

// ---------------------------------------------------------------------------
// MP-KV Checks: Idempotent Receipts (45..52)
// Each mutating call binds once and passes `a` to a single-use `*_done(a)` helper.
// ---------------------------------------------------------------------------
/// Seed multipart KV test buffers for snapshot and migration checks.
fn seed_mpkv_bufs(s:ints) -> ints =
  let s1 = p24_p4(s, 3072, 107, 49, 118, 49) in
  let s2 = p24_p4(s1, 3076, 107, 50, 118, 97) in
  let s3 = he_wr(s2, 3080, 108) in
  let s4 = p24_p4(s3, 3100, 82, 69, 86, 55) in
  let s5 = he_wr(he_wr(he_wr(s4, 3104, 86), 3105, 65), 3106, 76) in
  let s6 = p24_p4(p24_p4(s5, 3120, 82, 69, 86, 56), 3124, 78, 69, 87, 68) in
  let s7 = he_wr(he_wr(he_wr(s6, 3128, 65), 3129, 84), 3130, 65) in
  let s8 = p24_p4(s7, 3140, 82, 69, 86, 56) in
  he_wr(he_wr(he_wr(s8, 3144, 79), 3145, 75), 3146, 33);

// 45: Fresh idempotent put req_id=101, rev=7
/// Finalize and record assertion result for check c45.
fn c45_done(a:ints) -> ints =
  let ok = (he_rd(a, 4257) == 0 && he_rd(a, 4258) == 0 && he_rd(a, 4259) == 1 &&
            he_rd(a, 4260) == 7 && he_rd(a, 4266) == 1 && he_rd(a, 4256) == 1) ? 1 : 0 in
  rec(a, 45, ok);
/// Execute phase24 HTTP/KV contract check c45.
fn c45(s:ints) -> ints =
  c45_done(kv_idemp_put(kv_idemp_set_kv(kv_idemp_init(seed_mpkv_bufs(s), 512), 3072, 2, 3074, 2), 2560, 101, 1, 7));

// 46: Response-loss replay of req_id=101 -> zero duplicate WAL append
/// Finalize and record assertion result for check c46.
fn c46_done(a:ints, prev_pos:int, prev_clo:int, prev_chi:int) -> ints =
  let ok = (he_rd(a, 4257) == 1 && he_rd(a, 4258) == 1 && he_rd(a, 4259) == 1 &&
            he_rd(a, 4260) == 7 && he_rd(a, 4266) == 1 && he_rd(a, 4256) == 1 &&
            he_rd(a, 4264) == prev_pos && he_rd(a, 4270) == 1 &&
            he_rd(a, 4261) == prev_clo && he_rd(a, 4262) == prev_chi) ? 1 : 0 in
  rec(a, 46, ok);
/// Execute phase24 HTTP/KV contract check c46.
fn c46(s:ints) -> ints =
  let prev_pos = he_rd(s, 4264) in
  let prev_clo = he_rd(s, 4261) in
  let prev_chi = he_rd(s, 4262) in
  c46_done(kv_idemp_put(s, 2560, 101, 1, 7), prev_pos, prev_clo, prev_chi);

// 47: Distinct req_id=102, rev=8 -> seq=2, wal_written_count=2
/// Finalize and record assertion result for check c47.
fn c47_done(a:ints) -> ints =
  let ok = (he_rd(a, 4257) == 0 && he_rd(a, 4258) == 0 && he_rd(a, 4259) == 2 &&
            he_rd(a, 4260) == 8 && he_rd(a, 4266) == 2 && he_rd(a, 4256) == 2) ? 1 : 0 in
  rec(a, 47, ok);
/// Execute phase24 HTTP/KV contract check c47.
fn c47(s:ints) -> ints =
  c47_done(kv_idemp_put(kv_idemp_set_kv(s, 3076, 2, 3078, 3), 2560, 102, 1, 8));

// 48: Replay req_id=101 after req_id=102 -> still returns seq=1, rev=7, wal_off=0
/// Finalize and record assertion result for check c48.
fn c48_done(a:ints) -> ints =
  let ok = (he_rd(a, 4257) == 1 && he_rd(a, 4258) == 1 && he_rd(a, 4259) == 1 &&
            he_rd(a, 4260) == 7 && he_rd(a, 4263) == 0 && he_rd(a, 4266) == 2 &&
            he_rd(a, 4270) == 2) ? 1 : 0 in
  rec(a, 48, ok);
/// Execute phase24 HTTP/KV contract check c48.
fn c48(s:ints) -> ints =
  c48_done(kv_idemp_put(s, 2560, 101, 1, 9));

// 49: WAL recovery scanner confirms exactly 2 unique records (no dup on disk)
/// Finalize and record assertion result for check c49.
fn c49_done(a:ints, wlen:int) -> ints =
  let ok = (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 2 &&
            he_rd(a, 1123) == wlen && he_rd(a, 1125) == 2) ? 1 : 0 in
  rec(a, 49, ok);
/// Execute phase24 HTTP/KV contract check c49.
fn c49(s:ints) -> ints =
  let wlen = he_rd(s, 4264) in
  c49_done(wal_recover_scan(s, 2560, wlen, 8), wlen);

// 50: Zero request_id rejected (-1)
/// Finalize and record assertion result for check c50.
fn c50_done(a:ints, prev_cnt:int) -> ints =
  let ok = (he_rd(a, 4257) == -1 && he_rd(a, 4258) == 0 && he_rd(a, 4266) == prev_cnt) ? 1 : 0 in
  rec(a, 50, ok);
/// Execute phase24 HTTP/KV contract check c50.
fn c50(s:ints) -> ints =
  let prev_cnt = he_rd(s, 4266) in
  c50_done(kv_idemp_put(s, 2560, 0, 1, 7), prev_cnt);

// 51: Negative request_id rejected (-1)
/// Finalize and record assertion result for check c51.
fn c51_done(a:ints, prev_cnt:int) -> ints =
  let ok = (he_rd(a, 4257) == -1 && he_rd(a, 4258) == 0 && he_rd(a, 4266) == prev_cnt) ? 1 : 0 in
  rec(a, 51, ok);
/// Execute phase24 HTTP/KV contract check c51.
fn c51(s:ints) -> ints =
  let prev_cnt = he_rd(s, 4266) in
  c51_done(kv_idemp_put(s, 2560, -5, 1, 7), prev_cnt);

// 52: Receipt table full (16 slots) fails closed (-2)
/// Fill one byte of a synthetic receipt payload buffer.
fn fill_rcpt_step(s:ints, i:int, base_req:int) -> ints =
  kv_idemp_put(s, 2560, base_req + i, 1, 8);
/// Finalize and record assertion result for check c52.
fn c52_done(a:ints) -> ints =
  let ok = (he_rd(a, 4256) == 16 && he_rd(a, 4257) == -2 && he_rd(a, 4258) == 0) ? 1 : 0 in
  rec(a, 52, ok);
/// Execute phase24 HTTP/KV contract check c52.
fn c52(s:ints) -> ints =
  c52_done(kv_idemp_put(iterate(fill_rcpt_step, 14, kv_idemp_set_kv(s, 3072, 2, 3074, 2), 200), 2560, 999, 1, 8));

// ---------------------------------------------------------------------------
// MP-KV Checks: rev7 / rev8 Dual-Version Snapshot Isolation (53..60)
// ---------------------------------------------------------------------------
/// Finalize and record assertion result for check c53.
fn c53_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 7 && he_rd(a, 4377) == 7 &&
            he_rb(a, 512) == 82 && he_rb(a, 515) == 55) ? 1 : 0 in
  rec(a, 53, ok);
/// Execute phase24 HTTP/KV contract check c53.
fn c53(s:ints) -> ints =
  c53_done(kv_snap_read_active(kv_snap_set_active(kv_snap_store_slot(kv_snap_init(s), 0, 7, 3100, 7), 7), 512));

/// Finalize and record assertion result for check c54.
fn c54_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4369) == 1) ? 1 : 0 in
  rec(a, 54, ok);
/// Execute phase24 HTTP/KV contract check c54.
fn c54(s:ints) -> ints =
  c54_done(kv_snap_pin(s, 7));

/// Finalize and record assertion result for check c55.
fn c55_done(a:ints) -> ints =
  let ok = (he_rd(a, 4364) == 8 && he_rd(a, 4369) == 1 && he_rd(a, 4370) == 8) ? 1 : 0 in
  rec(a, 55, ok);
/// Execute phase24 HTTP/KV contract check c55.
fn c55(s:ints) -> ints =
  c55_done(kv_snap_set_active(kv_snap_store_slot(s, 1, 8, 3120, 11), 8));

/// Finalize and record assertion result for check c56.
fn c56_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 7 && he_rd(a, 4377) == 7 &&
            he_rb(a, 515) == 55 && he_rd(a, 4378) == he_rd(a, 4367) &&
            he_rd(a, 4379) == he_rd(a, 4368)) ? 1 : 0 in
  rec(a, 56, ok);
/// Execute phase24 HTTP/KV contract check c56.
fn c56(s:ints) -> ints =
  c56_done(kv_snap_read(s, 7, 512));

/// Finalize and record assertion result for check c57.
fn c57_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 8 && he_rd(a, 4377) == 11 &&
            he_rb(a, 547) == 56 && he_rb(a, 548) == 78 &&
            he_rd(a, 4378) == he_rd(a, 4372) && he_rd(a, 4379) == he_rd(a, 4373)) ? 1 : 0 in
  rec(a, 57, ok);
/// Execute phase24 HTTP/KV contract check c57.
fn c57(s:ints) -> ints =
  c57_done(kv_snap_read_active(s, 544));

/// Execute phase24 HTTP/KV contract check c58.
fn c58(s:ints) -> ints =
  let diff = (he_rd(s, 4367) != he_rd(s, 4372) || he_rd(s, 4368) != he_rd(s, 4373)) ? 1 : 0 in
  rec(s, 58, diff);

/// Finalize and record assertion result for check c59.
fn c59_done(b:ints, p_err:int) -> ints =
  let ok = (p_err == -1 && he_rd(b, 4375) == -1) ? 1 : 0 in
  rec(b, 59, ok);
/// Verify snapshot pin invariant for check c59.
fn c59_pin(a:ints) -> ints =
  let p_err = he_rd(a, 4375) in
  c59_done(kv_snap_read(a, 99, 576), p_err);
/// Execute phase24 HTTP/KV contract check c59.
fn c59(s:ints) -> ints =
  c59_pin(kv_snap_pin(s, 99));

/// Finalize and record assertion result for check c60.
fn c60_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4369) == 0) ? 1 : 0 in
  rec(a, 60, ok);
/// Execute phase24 HTTP/KV contract check c60.
fn c60(s:ints) -> ints =
  c60_done(kv_snap_unpin(kv_snap_unpin(s, 7), 7));

// ---------------------------------------------------------------------------
// MP-KV Checks: CRC-32C + FNV-1a Migration Integrity & Rollback (61..68)
// ---------------------------------------------------------------------------
/// Finalize and record assertion result for check c61.
fn c61_done(a:ints) -> ints =
  let ok = (he_rd(a, 4926) == 45340 && he_rd(a, 4927) == 48006) ? 1 : 0 in
  rec(a, 61, ok);
/// Execute phase24 HTTP/KV contract check c61.
fn c61(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 0, 49, 50, 51, 52), 4, 53, 54, 55, 56) in
  c61_done(wal_fnv1a(he_wr(s1, 8, 57), 0, 9, 4926, 4927));

/// Finalize and record assertion result for check c62.
fn c62_done(a:ints) -> ints =
  let ok = (he_rd(a, 4364) == 7 && he_rd(a, 4922) == 0 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 62, ok);
/// Execute phase24 HTTP/KV contract check c62.
fn c62(s:ints) -> ints =
  c62_done(wal_fnv1a(wal_crc32c(kv_snap_set_active(s, 7), 3140, 7, 4940, 4941), 3140, 7, 4942, 4943));

/// Finalize and record assertion result for check c63.
fn c63_done(a:ints) -> ints =
  let ok = (he_rd(a, 4920) == -1 && he_rd(a, 4364) == 7 &&
            he_rd(a, 4921) == 7 && he_rd(a, 4922) == 1 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 63, ok);
/// Execute phase24 HTTP/KV contract check c63.
fn c63(s:ints) -> ints =
  let c0 = he_rd(s, 4940) ^ 1 in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) in
  c63_done(kv_migrate_activate(kv_mig_set_manifest(s, 7, c0, c1, f0, f1), 1, 8, 3140, 7));

/// Finalize and record assertion result for check c64.
fn c64_done(a:ints) -> ints =
  let ok = (he_rd(a, 4920) == -2 && he_rd(a, 4364) == 7 &&
            he_rd(a, 4921) == 7 && he_rd(a, 4922) == 2 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 64, ok);
/// Execute phase24 HTTP/KV contract check c64.
fn c64(s:ints) -> ints =
  let c0 = he_rd(s, 4940) in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) ^ 1 in
  c64_done(kv_migrate_activate(kv_mig_set_manifest(s, 7, c0, c1, f0, f1), 1, 8, 3140, 7));

/// Finalize and record assertion result for check c65.
fn c65_done(a:ints) -> ints =
  let ok = (he_rd(a, 4920) == -3 && he_rd(a, 4364) == 7 &&
            he_rd(a, 4921) == 7 && he_rd(a, 4922) == 3 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 65, ok);
/// Execute phase24 HTTP/KV contract check c65.
fn c65(s:ints) -> ints =
  let c0 = he_rd(s, 4940) in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) in
  c65_done(kv_migrate_activate(kv_mig_set_manifest(s, 8, c0, c1, f0, f1), 1, 8, 3140, 7));

/// Finalize and record assertion result for check c66.
fn c66_done(a:ints) -> ints =
  let ok = (he_rd(a, 4920) == -4 && he_rd(a, 4364) == 7 &&
            he_rd(a, 4922) == 4 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 66, ok);
/// Execute phase24 HTTP/KV contract check c66.
fn c66(s:ints) -> ints =
  let c0 = he_rd(s, 4940) in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) in
  c66_done(kv_migrate_activate(kv_mig_set_manifest(s, 7, c0, c1, f0, f1), 2, 8, 3140, 7));

/// Finalize and record assertion result for check c67.
fn c67_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 7 &&
            he_rd(a, 4377) == 7 && he_rb(a, 611) == 55) ? 1 : 0 in
  rec(a, 67, ok);
/// Execute phase24 HTTP/KV contract check c67.
fn c67(s:ints) -> ints =
  c67_done(kv_snap_read_active(s, 608));

/// Finalize and record assertion result for check c68.
fn c68_done(b:ints) -> ints =
  let ok = (he_rd(b, 4920) == 0 && he_rd(b, 4921) == 8 && he_rd(b, 4923) == 1 &&
            he_rd(b, 4364) == 8 && he_rd(b, 4376) == 8 && he_rd(b, 4377) == 7 &&
            he_rb(b, 644) == 79 && he_rb(b, 645) == 75 && he_rb(b, 646) == 33) ? 1 : 0 in
  rec(b, 68, ok);
/// Execute phase24 HTTP/KV contract check c68.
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
/// Check exact equality of two bounded slices in the HTTP-KV router buffer.
fn hkr_eq(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (he_rb(s, off) == b0 && he_rb(s, off + 1) == b1 && he_rb(s, off + 2) == b2 && he_rb(s, off + 3) == b3) ? 1 : 0;

// Detect route from request line at s[req_off..].
/// Match an HTTP request path against supported KV API routes.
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
/// Fold one ASCII digit into a parsed request ID integer.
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

/// Scan request headers for the request-id header token.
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

/// Extract and parse the numeric request-id header value.
fn hkr_parse_req_id(s:ints, req_off:int, req_len:int) -> ints =
  let s0 = he_wr(he_wr(he_wr(s, 5020, 0), 5021, -1), 5022, 0) in
  iterate(hkr_find_req_id_step, req_len, s0, req_off, req_len);

// Branchless router tail: writes summary fields into s[5000..5015].
// Reads s[5023] internally so callers pass s7 strictly once (linear SSA).
/// Finalize HTTP response status, length, and trailer bytes.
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
/// Format HTTP status line and code for a PUT KV response.
fn hkr_put_status(s:ints) -> ints =
  let st = he_rd(s, 4257) in
  let http_st = (st == 0 || st == 1) ? 200 : st == -2 ? 507 : st == -1 ? 400 : 500 in
  he_wr(s, 5023, http_st);

/// Format HTTP status line and code for a snapshot response.
fn hkr_snap_status(s:ints) -> ints =
  he_wr(s, 5023, he_rd(s, 4375) == 0 ? 200 : 404);

/// Format HTTP status line and code for a migration response.
fn hkr_mig_status(s:ints) -> ints =
  he_wr(s, 5023, he_rd(s, 4920) == 0 ? 200 : 409);

/// Advance one step of the HTTP PUT KV handler state machine.
fn hkr_put_step(s:ints, i:int, req_id:int) -> ints =
  hkr_put_status(kv_idemp_put(s, 2700, req_id, 1, he_rd(s, 4364)));

/// Advance one step of the HTTP snapshot handler state machine.
fn hkr_snap_step(s:ints, i:int, rev:int, dst_off:int) -> ints =
  hkr_snap_status(kv_snap_read(s, rev, dst_off));

/// Advance one step of the HTTP active-version query handler.
fn hkr_active_step(s:ints, i:int, dst_off:int) -> ints =
  hkr_snap_status(kv_snap_read_active(s, dst_off));

/// Advance one step of the HTTP migration handler state machine.
fn hkr_mig_step(s:ints, i:int, src:int, len:int) -> ints =
  hkr_mig_status(kv_migrate_activate(s, 1, 8, src, len));

/// Execute PUT KV route handler when route matches.
fn hkr_exec_put_if(s:ints, en:int, req_id:int) -> ints =
  let bad = (en != 0 && req_id <= 0) ? 1 : 0 in
  let do_put = (en != 0 && req_id > 0) ? 1 : 0 in
  iterate(hkr_put_step, do_put, kw_cwr(s, 5023, 400, bad), req_id);

/// Execute snapshot route handler when route matches.
fn hkr_exec_snap_if(s:ints, en:int, rev:int, dst_off:int) -> ints =
  iterate(hkr_snap_step, en, s, rev, dst_off);

/// Execute active-version route handler when route matches.
fn hkr_exec_active_if(s:ints, en:int, dst_off:int) -> ints =
  iterate(hkr_active_step, en, s, dst_off);

/// Execute migration route handler when route matches.
fn hkr_exec_mig_if(s:ints, en:int, src:int, len:int) -> ints =
  iterate(hkr_mig_step, en, s, src, len);

/// Dispatch a parsed HTTP request to the matching KV route handler.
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

/// Validate parsed HTTP request framing and dispatch to handler.
fn hkr_after_parse(s:ints, req_off:int, req_len:int) -> ints =
  let h_ok = he_rd(s, 1024) in
  let route = h_ok != 0 ? hkr_match_route(s, req_off) : 0 in
  let s1 = (h_ok != 0 && route == 1) ? hkr_parse_req_id(s, req_off, req_len) : he_wr(s, 5021, -1) in
  let req_id = he_rd(s1, 5021) in
  hkr_dispatch_parsed(s1, h_ok, route, req_id);

/// Parse an incoming HTTP/1.1 request and dispatch it through KV handlers.
fn http_kv_dispatch(s:ints, req_off:int, req_len:int) -> ints =
  hkr_after_parse(http1_parse(s, req_off, req_len), req_off, req_len);

// Helpers to write HTTP request strings into s[0..]
/// Initialize end-to-end HTTP-to-KV test request and state buffers.
fn seed_e2e_bufs(s:ints) -> ints =
  // "REV7IMM" (7B) at s[3150..3156]
  let s1 = p24_p4(s, 3150, 82, 69, 86, 55) in
  let s2 = he_wr(he_wr(he_wr(s1, 3154, 73), 3155, 77), 3156, 77) in
  // "REV8LIVE" (8B) at s[3170..3177]
  let s3 = p24_p4(p24_p4(s2, 3170, 82, 69, 86, 56), 3174, 76, 73, 86, 69) in
  // key "ek" (2B) at 3180, val "vA" (2B) at 3182, val "vB" (2B) at 3184
  let s4 = p24_p4(s3, 3180, 101, 107, 118, 65) in
  he_wr(he_wr(s4, 3184, 118), 3185, 66);

// PUT /kv HTTP/1.1 with Host: x and X-Req-Id: DDD (44B)

/// Build a synthetic HTTP PUT request targeting a KV key.
fn put_kv_req(s:ints, d0:int, d1:int, d2:int) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 72, 111), 20, 115, 116, 58, 32) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 120, 13, 10, 88), 28, 45, 82, 101, 113), 32, 45, 73, 100, 58) in
  let s4 = p24_p4(p24_p4(s3, 36, 32, d0, d1, d2), 40, 13, 10, 13, 10) in
  s4;

// 69: Init clean E2E HTTP->KV->WAL state (rev7="REV7IMM", active_rev=7, wal_cap=512)
/// Finalize and record assertion result for check c69.
fn c69_done(a:ints) -> ints =
  let ok = (he_rd(a, 4364) == 7 && he_rd(a, 4266) == 0 && he_rd(a, 4922) == 0 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 69, ok);
/// Execute phase24 HTTP/KV contract check c69.
fn c69(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(seed_e2e_bufs(s), 512), 3180, 2, 3182, 2) in
  let s1 = kv_snap_set_active(kv_snap_store_slot(kv_snap_init(s0), 0, 7, 3150, 7), 7) in
  let s2 = wal_crc32c(s1, 3170, 8, 4944, 4945) in
  c69_done(wal_fnv1a(s2, 3170, 8, 4946, 4947));

// Shared multi-callsite checkers (prevents single-callsite inlining from
// re-evaluating the mutating http_kv_dispatch argument across he_rd(a, ...)).
/// Verify HTTP PUT KV response status and persisted state.
fn hkr_chk_put(a:ints, id:int, exp_req:int, exp_dup:int, exp_seq_wal:int, exp_dupc_arev:int) -> ints =
  let exp_seq = ((exp_seq_wal & 4294967295) << 32) >> 32 in
  let exp_wal = exp_seq_wal >> 32 in
  let exp_dupc = ((exp_dupc_arev & 4294967295) << 32) >> 32 in
  let exp_arev = exp_dupc_arev >> 32 in
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 1 && he_rd(a, 5002) == exp_req &&
            he_rd(a, 5003) == exp_dup && he_rd(a, 5004) == exp_seq &&
            he_rd(a, 5013) == exp_wal && he_rd(a, 5014) == exp_dupc &&
            (exp_arev == 0 || he_rd(a, 5009) == exp_arev)) ? 1 : 0 in
  rec(a, id, ok);

/// Verify HTTP migration response status and updated schema version.
fn hkr_chk_mig(a:ints, id:int, exp_st:int, exp_err:int, exp_arev:int, exp_rb_cm:int) -> ints =
  let exp_rb = ((exp_rb_cm & 4294967295) << 32) >> 32 in
  let exp_cm = exp_rb_cm >> 32 in
  let ok = (he_rd(a, 5000) == exp_st && he_rd(a, 5001) == 5 && he_rd(a, 5010) == exp_err &&
            he_rd(a, 5009) == exp_arev && he_rd(a, 5011) == exp_rb && he_rd(a, 5012) == exp_cm) ? 1 : 0 in
  rec(a, id, ok);

// 70: PUT /kv X-Req-Id: 701 -> 200, dup=0, seq=1, wal_written=1
/// Execute phase24 HTTP/KV contract check c70.
fn c70(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 70, 701, 0, (((1) & 4294967295) | (((1) & 4294967295) << 32)), (((0) & 4294967295) | (((0) & 4294967295) << 32)));

// 71: Replay PUT /kv X-Req-Id: 701 -> 200, dup=1, seq=1, wal_written still 1
/// Execute phase24 HTTP/KV contract check c71.
fn c71(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 71, 701, 1, (((1) & 4294967295) | (((1) & 4294967295) << 32)), (((1) & 4294967295) | (((0) & 4294967295) << 32)));

// 72: Second PUT /kv X-Req-Id: 702 body="vB" -> 200, dup=0, seq=2, wal_written=2
/// Execute phase24 HTTP/KV contract check c72.
fn c72(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 55, 48, 50), 0, 44), 72, 702, 0, (((2) & 4294967295) | (((2) & 4294967295) << 32)), (((1) & 4294967295) | (((0) & 4294967295) << 32)));

// 73: WAL recovery scanner confirms exactly 2 unique records at s[2700..]
/// Finalize and record assertion result for check c73.
fn c73_done(a:ints, wlen:int) -> ints =
  let ok = (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 2 && he_rd(a, 1123) == wlen) ? 1 : 0 in
  rec(a, 73, ok);
/// Execute phase24 HTTP/KV contract check c73.
fn c73(s:ints) -> ints =
  let wlen = he_rd(s, 4264) in
  c73_done(wal_recover_scan(s, 2700, wlen, 8), wlen);

// 74: PUT /kv missing X-Req-Id -> 400, wal_written still 2
/// Finalize and record assertion result for check c74.
fn c74_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 400 && he_rd(a, 5001) == 1 && he_rd(a, 5013) == 2) ? 1 : 0 in
  rec(a, 74, ok);
/// Execute phase24 HTTP/KV contract check c74.
fn c74(s:ints) -> ints =
  // PUT /kv HTTP/1.1 Host: x (29B)
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 72, 111), 20, 115, 116, 58, 32) in
  let s3 = p24_p4(he_wr(s2, 24, 120), 25, 13, 10, 13, 10) in
  c74_done(http_kv_dispatch(s3, 0, 29));

// 75: PUT /kv X-Req-Id: 000 -> 400, wal_written still 2
/// Finalize and record assertion result for check c75.
fn c75_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 400 && he_rd(a, 5001) == 1 && he_rd(a, 5013) == 2) ? 1 : 0 in
  rec(a, 75, ok);
/// Execute phase24 HTTP/KV contract check c75.
fn c75(s:ints) -> ints =
  c75_done(http_kv_dispatch(put_kv_req(s, 48, 48, 48), 0, 44));

// 76: Smuggled HTTP/1.1 CL + TE: chunked -> 400, route=0, wal_written still 2
/// Finalize and record assertion result for check c76.
fn c76_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 400 && he_rd(a, 5001) == 0 && he_rd(a, 5013) == 2) ? 1 : 0 in
  rec(a, 76, ok);
/// Execute phase24 HTTP/KV contract check c76.
fn c76(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 67, 111), 20, 110, 116, 101, 110) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 116, 45, 76, 101), 28, 110, 103, 116, 104), 32, 58, 32, 50, 13) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 36, 10, 84, 114, 97), 40, 110, 115, 102, 101), 44, 114, 45, 69, 110) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 48, 99, 111, 100, 105), 52, 110, 103, 58, 32), 56, 99, 104, 117, 110) in
  let s6 = p24_p4(p24_p4(s5, 60, 107, 101, 100, 13), 64, 10, 13, 10, 0) in
  c76_done(http_kv_dispatch(s6, 0, 67));

// GET /v/rev7 HTTP/1.1 Host: x (33B)
/// Build a synthetic HTTP GET request for a specific KV revision.
fn get_rev_req(s:ints, b10:int) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 118, 47, 114), 8, 101, 118, b10, 32) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 72, 84, 84, 80), 16, 47, 49, 46, 49), 20, 13, 10, 72, 111) in
  let s3 = p24_p4(p24_p4(s2, 24, 115, 116, 58, 32), 28, 120, 13, 10, 13) in
  he_wr(s3, 32, 10);

// 77: Pin open reader on rev7 + GET /v/rev7 -> 200, rev=7, "REV7IMM"
/// Finalize and record assertion result for check c77.
fn c77_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 2 && he_rd(a, 5005) == 7 &&
            he_rd(a, 5006) == 7 && he_rd(a, 4369) == 1 && he_rb(a, 703) == 55 && he_rb(a, 704) == 73) ? 1 : 0 in
  rec(a, 77, ok);
/// Execute phase24 HTTP/KV contract check c77.
fn c77(s:ints) -> ints =
  c77_done(http_kv_dispatch(get_rev_req(kv_snap_pin(s, 7), 55), 0, 33));

// GET /v/active HTTP/1.1 Host: x (35B)
/// Build a synthetic HTTP GET request for the active KV snapshot.
fn get_active_req(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 118, 47, 97), 8, 99, 116, 105, 118) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 101, 32, 72, 84), 16, 84, 80, 47, 49), 20, 46, 49, 13, 10) in
  let s3 = p24_p4(p24_p4(s2, 24, 72, 111, 115, 116), 28, 58, 32, 120, 13) in
  he_wr(he_wr(he_wr(s3, 32, 10), 33, 13), 34, 10);

// 78: GET /v/active before migration -> 200, rev=7
/// Finalize and record assertion result for check c78.
fn c78_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 4 && he_rd(a, 5005) == 7 && he_rd(a, 5006) == 7) ? 1 : 0 in
  rec(a, 78, ok);
/// Execute phase24 HTTP/KV contract check c78.
fn c78(s:ints) -> ints =
  c78_done(http_kv_dispatch(get_active_req(s), 0, 35));

// 79: GET /v/rev8 before migration exists -> 404 fail-closed
/// Finalize and record assertion result for check c79.
fn c79_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 404 && he_rd(a, 5001) == 3) ? 1 : 0 in
  rec(a, 79, ok);
/// Execute phase24 HTTP/KV contract check c79.
fn c79(s:ints) -> ints =
  c79_done(http_kv_dispatch(get_rev_req(s, 56), 0, 33));

// POST /mig/rev8 HTTP/1.1 Host: x (36B)
/// Build a synthetic HTTP POST request to trigger schema migration.
fn post_mig_req(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 109, 105), 8, 103, 47, 114, 101) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 118, 56, 32, 72), 16, 84, 84, 80, 47), 20, 49, 46, 49, 13) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 10, 72, 111, 115), 28, 116, 58, 32, 120), 32, 13, 10, 13, 10) in
  s3;

// 80: POST /mig/rev8 with tampered CRC-32C -> 409 rollback, active stays 7
/// Execute phase24 HTTP/KV contract check c80.
fn c80(s:ints) -> ints =
  let c0 = he_rd(s, 4944) ^ 1 in
  let c1 = he_rd(s, 4945) in
  let f0 = he_rd(s, 4946) in
  let f1 = he_rd(s, 4947) in
  hkr_chk_mig(http_kv_dispatch(post_mig_req(kv_mig_set_manifest(s, 8, c0, c1, f0, f1)), 0, 36), 80, 409, -1, 7, (((1) & 4294967295) | (((0) & 4294967295) << 32)));

// 81: POST /mig/rev8 with tampered FNV-1a -> 409 rollback, active stays 7
/// Execute phase24 HTTP/KV contract check c81.
fn c81(s:ints) -> ints =
  let c0 = he_rd(s, 4944) in
  let c1 = he_rd(s, 4945) in
  let f0 = he_rd(s, 4946) in
  let f1 = he_rd(s, 4947) ^ 1 in
  hkr_chk_mig(http_kv_dispatch(post_mig_req(kv_mig_set_manifest(s, 8, c0, c1, f0, f1)), 0, 36), 81, 409, -2, 7, (((2) & 4294967295) | (((0) & 4294967295) << 32)));

// 82: POST /mig/rev8 with length mismatch -> 409 rollback, active stays 7
/// Execute phase24 HTTP/KV contract check c82.
fn c82(s:ints) -> ints =
  let c0 = he_rd(s, 4944) in
  let c1 = he_rd(s, 4945) in
  let f0 = he_rd(s, 4946) in
  let f1 = he_rd(s, 4947) in
  hkr_chk_mig(http_kv_dispatch(post_mig_req(kv_mig_set_manifest(s, 9, c0, c1, f0, f1)), 0, 36), 82, 409, -3, 7, (((3) & 4294967295) | (((0) & 4294967295) << 32)));

// 83: POST /mig/rev8 valid CRC-32C + FNV-1a + len -> 200 commit, active=8
/// Execute phase24 HTTP/KV contract check c83.
fn c83(s:ints) -> ints =
  let c0 = he_rd(s, 4944) in
  let c1 = he_rd(s, 4945) in
  let f0 = he_rd(s, 4946) in
  let f1 = he_rd(s, 4947) in
  hkr_chk_mig(http_kv_dispatch(post_mig_req(kv_mig_set_manifest(s, 8, c0, c1, f0, f1)), 0, 36), 83, 200, 0, 8, (((3) & 4294967295) | (((1) & 4294967295) << 32)));

// 84: Pinned GET /v/rev7 AFTER rev8 activated -> still reads immutable "REV7IMM"
/// Finalize and record assertion result for check c84.
fn c84_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 2 && he_rd(a, 5005) == 7 &&
            he_rd(a, 5006) == 7 && he_rd(a, 4369) == 1 && he_rb(a, 703) == 55 &&
            he_rb(a, 704) == 73 && he_rd(a, 5007) == he_rd(a, 4367) &&
            he_rd(a, 5008) == he_rd(a, 4368)) ? 1 : 0 in
  rec(a, 84, ok);
/// Execute phase24 HTTP/KV contract check c84.
fn c84(s:ints) -> ints =
  c84_done(http_kv_dispatch(get_rev_req(s, 55), 0, 33));

// 85: New GET /v/active AFTER rev8 activated -> reads "REV8LIVE"
/// Finalize and record assertion result for check c85.
fn c85_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 4 && he_rd(a, 5005) == 8 &&
            he_rd(a, 5006) == 8 && he_rb(a, 743) == 56 && he_rb(a, 744) == 76) ? 1 : 0 in
  rec(a, 85, ok);
/// Execute phase24 HTTP/KV contract check c85.
fn c85(s:ints) -> ints =
  c85_done(http_kv_dispatch(get_active_req(s), 0, 35));

// 86: Explicit GET /v/rev8 -> 200, rev=8, distinct CRC from rev7
/// Finalize and record assertion result for check c86.
fn c86_done(a:ints) -> ints =
  let diff = (he_rd(a, 4367) != he_rd(a, 4372) || he_rd(a, 4368) != he_rd(a, 4373)) ? 1 : 0 in
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 3 && he_rd(a, 5005) == 8 &&
            he_rd(a, 5006) == 8 && diff == 1) ? 1 : 0 in
  rec(a, 86, ok);
/// Execute phase24 HTTP/KV contract check c86.
fn c86(s:ints) -> ints =
  c86_done(http_kv_dispatch(get_rev_req(s, 56), 0, 33));

// 87: Unknown route GET /nope -> 404, route=0
/// Finalize and record assertion result for check c87.
fn c87_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 404 && he_rd(a, 5001) == 0) ? 1 : 0 in
  rec(a, 87, ok);
/// Execute phase24 HTTP/KV contract check c87.
fn c87(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 71, 69, 84, 32), 4, 47, 110, 111, 112), 8, 101, 32, 72, 84) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 84, 80, 47, 49), 16, 46, 49, 13, 10), 20, 72, 111, 115, 116) in
  let s3 = p24_p4(p24_p4(s2, 24, 58, 32, 120, 13), 28, 10, 13, 10, 0) in
  c87_done(http_kv_dispatch(s3, 0, 31));

// 88: Replay PUT /kv X-Req-Id: 701 AFTER migration to rev8 -> still returns dup=1, seq=1, wal_written=2
/// Execute phase24 HTTP/KV contract check c88.
fn c88(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 88, 701, 1, (((1) & 4294967295) | (((2) & 4294967295) << 32)), (((2) & 4294967295) | (((8) & 4294967295) << 32)));

// ---------------------------------------------------------------------------
// MP-KV3: Torn WAL Crash-Recovery, 3-Rev (rev7->rev8->rev9) Isolation,
// Keep-Alive Replay & Malformed/Oversized HTTP Rejections (checks 89..108)
// ---------------------------------------------------------------------------

// Shared multi-callsite checkers (prevents eager single-callsite re-eval)
/// Scan WAL records and verify sequential integrity during gate check.
fn wal_chk_scan(a:ints, id:int, e_ok:int, e_err:int, e_cnt:int, e_bytes_torn:int) -> ints =
  let e_bytes = ((e_bytes_torn & 4294967295) << 32) >> 32 in
  let e_torn = e_bytes_torn >> 32 in
  let ok = (he_rd(a, 1120) == e_ok && he_rd(a, 1121) == e_err &&
            he_rd(a, 1122) == e_cnt && he_rd(a, 1123) == e_bytes &&
            he_rd(a, 1129) == e_torn) ? 1 : 0 in
  rec(a, id, ok);

/// Verify malformed HTTP request is rejected with fail-closed error.
fn hkr_chk_bad_http(a:ints, id:int, exp_wal:int) -> ints =
  let ok = (he_rd(a, 5000) == 400 && he_rd(a, 5013) == exp_wal) ? 1 : 0 in
  rec(a, id, ok);

/// Compare two 8-byte words inside a snapshot header or digest.
fn snap_eq8(s:ints, off:int, b01:int, b23:int, b45:int, b67:int) -> int =
  let b0 = ((b01 & 4294967295) << 32) >> 32 in
  let b1 = b01 >> 32 in
  let b2 = ((b23 & 4294967295) << 32) >> 32 in
  let b3 = b23 >> 32 in
  let b4 = ((b45 & 4294967295) << 32) >> 32 in
  let b5 = b45 >> 32 in
  let b6 = ((b67 & 4294967295) << 32) >> 32 in
  let b7 = b67 >> 32 in
  (he_rb(s, off) == b0 && he_rb(s, off + 1) == b1 &&
   he_rb(s, off + 2) == b2 && he_rb(s, off + 3) == b3 &&
   he_rb(s, off + 4) == b4 && he_rb(s, off + 5) == b5 &&
   he_rb(s, off + 6) == b6 && he_rb(s, off + 7) == b7) ? 1 : 0;

/// Verify migration-only KV state transition invariants.
fn kv_chk_mig_only(a:ints, id:int, e_err:int, e_arev:int, e_rb:int, e_cm:int) -> ints =
  let ok = (he_rd(a, 4920) == e_err && he_rd(a, 4364) == e_arev &&
            he_rd(a, 4922) == e_rb && he_rd(a, 4923) == e_cm) ? 1 : 0 in
  rec(a, id, ok);

// Group A: Torn/Truncated WAL Tail Crash-Recovery on E2E WAL buffer s[2700..] (2x28B = 56B)
// 89: Clean recovery of 2 committed records (56B)
/// Execute phase24 HTTP/KV contract check c89.
fn c89(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 56, 8), 89, 1, 0, 2, (((56) & 4294967295) | (((0) & 4294967295) << 32)));

// 90: Tail truncated by 1 byte (55B) -> discard rec #2 cleanly, preserve rec #1 (28B)
/// Execute phase24 HTTP/KV contract check c90.
fn c90(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 55, 8), 90, 1, -7, 1, (((28) & 4294967295) | (((1) & 4294967295) << 32)));

// 91: Tail truncated inside rec #2 header (31B) -> discard rec #2, preserve rec #1 (28B)
/// Execute phase24 HTTP/KV contract check c91.
fn c91(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 31, 8), 91, 1, -7, 1, (((28) & 4294967295) | (((1) & 4294967295) << 32)));

// 92: Corrupt CRC byte on rec #2 (restore byte afterward) -> stop_err=-5, preserve rec #1
/// Finalize and record assertion result for check c92.
fn c92_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -5 &&
            he_rd(a, 1122) == 1 && he_rd(a, 1123) == 28 && he_rd(a, 1129) == 0) ? 1 : 0 in
  rec(he_wr(a, 2755, old_b), 92, ok);
/// Execute phase24 HTTP/KV contract check c92.
fn c92(s:ints) -> ints =
  let old_b = he_rb(s, 2755) in
  c92_done(wal_recover_scan(he_wr(s, 2755, old_b ^ 1), 2700, 56, 8), old_b);

// 93: Truncated first frame (4B) -> 0 committed records, 0 valid bytes, torn=1
/// Execute phase24 HTTP/KV contract check c93.
fn c93(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 4, 8), 93, 1, -7, 0, (((0) & 4294967295) | (((1) & 4294967295) << 32)));

// 94: Empty WAL buffer (0B) -> clean ok=1, err=0, count=0, valid_bytes=0
/// Execute phase24 HTTP/KV contract check c94.
fn c94(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 0, 8), 94, 1, 0, 0, (((0) & 4294967295) | (((0) & 4294967295) << 32)));

// Group B: 3-Revision rev7 -> rev8 -> rev9 Concurrent Pinned Isolation & Tampered rev9 Rollback
// 95: Seed "REV9PROD" (8B) at s[5200..5207], compute CRC-32C (5210..5211) & FNV-1a (5212..5213)
/// Finalize and record assertion result for check c95.
fn c95_done(a:ints) -> ints =
  let ok = (he_rd(a, 4364) == 8 && (he_rd(a, 5210) != 0 || he_rd(a, 5211) != 0) &&
            (he_rd(a, 5212) != 0 || he_rd(a, 5213) != 0)) ? 1 : 0 in
  rec(a, 95, ok);
/// Execute phase24 HTTP/KV contract check c95.
fn c95(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 5200, 82, 69, 86, 57), 5204, 80, 82, 79, 68) in
  let s2 = wal_crc32c(s1, 5200, 8, 5210, 5211) in
  c95_done(wal_fnv1a(s2, 5200, 8, 5212, 5213));

/// Verify snapshot pin retention protects referenced KV entries.
fn kv_chk_pin(a:ints, id:int, exp_cnt:int) -> ints =
  rec(a, id, (he_rd(a, 4375) == 0 && he_rd(a, 4374) == exp_cnt) ? 1 : 0);

// 96: Pin rev8 before attempting rev9 migration -> err=0, pin_count=1
/// Execute phase24 HTTP/KV contract check c96.
fn c96(s:ints) -> ints =
  kv_chk_pin(kv_snap_pin(s, 8), 96, 1);

// 97: Tampered rev9 CRC-32C -> fail-closed rollback (-1), active stays 8, rb=4, cm=1
/// Execute phase24 HTTP/KV contract check c97.
fn c97(s:ints) -> ints =
  let c0 = he_rd(s, 5210) ^ 1 in
  let c1 = he_rd(s, 5211) in
  let f0 = he_rd(s, 5212) in
  let f1 = he_rd(s, 5213) in
  kv_chk_mig_only(kv_migrate_activate(kv_mig_set_manifest(s, 8, c0, c1, f0, f1), 0, 9, 5200, 8), 97, -1, 8, 4, 1);

// 98: Tampered rev9 FNV-1a -> fail-closed rollback (-2), active stays 8, rb=5, cm=1
/// Execute phase24 HTTP/KV contract check c98.
fn c98(s:ints) -> ints =
  let c0 = he_rd(s, 5210) in
  let c1 = he_rd(s, 5211) in
  let f0 = he_rd(s, 5212) in
  let f1 = he_rd(s, 5213) ^ 1 in
  kv_chk_mig_only(kv_migrate_activate(kv_mig_set_manifest(s, 8, c0, c1, f0, f1), 0, 9, 5200, 8), 98, -2, 8, 5, 1);

// 99: Tampered rev9 length -> fail-closed rollback (-3), active stays 8, rb=6, cm=1
/// Execute phase24 HTTP/KV contract check c99.
fn c99(s:ints) -> ints =
  let c0 = he_rd(s, 5210) in
  let c1 = he_rd(s, 5211) in
  let f0 = he_rd(s, 5212) in
  let f1 = he_rd(s, 5213) in
  kv_chk_mig_only(kv_migrate_activate(kv_mig_set_manifest(s, 10, c0, c1, f0, f1), 0, 9, 5200, 8), 99, -3, 8, 6, 1);

// 100: Pinned rev8 remains immutable "REV8LIVE" after 3 failed rev9 migrations
/// Execute phase24 HTTP/KV contract check c100.
fn c100(s:ints) -> ints =
  let a = kv_snap_read(s, 8, 5220) in
  rec(a, 100, (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 8 && he_rd(a, 4377) == 8 &&
               snap_eq8(a, 5220, (((82) & 4294967295) | (((69) & 4294967295) << 32)), (((86) & 4294967295) | (((56) & 4294967295) << 32)), (((76) & 4294967295) | (((73) & 4294967295) << 32)), (((86) & 4294967295) | (((69) & 4294967295) << 32))) == 1) ? 1 : 0);

// 101: Valid rev9 manifest commits -> active=9, cm=2, rb=6, read_active="REV9PROD"
/// Finalize and record assertion result for check c101.
fn c101_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4364) == 9 && he_rd(a, 4923) == 2 &&
            he_rd(a, 4922) == 6 && snap_eq8(a, 5230, (((82) & 4294967295) | (((69) & 4294967295) << 32)), (((86) & 4294967295) | (((57) & 4294967295) << 32)), (((80) & 4294967295) | (((82) & 4294967295) << 32)), (((79) & 4294967295) | (((68) & 4294967295) << 32))) == 1) ? 1 : 0 in
  rec(a, 101, ok);
/// Execute phase24 HTTP/KV contract check c101.
fn c101(s:ints) -> ints =
  let c0 = he_rd(s, 5210) in
  let c1 = he_rd(s, 5211) in
  let f0 = he_rd(s, 5212) in
  let f1 = he_rd(s, 5213) in
  let s1 = kv_migrate_activate(kv_mig_set_manifest(s, 8, c0, c1, f0, f1), 0, 9, 5200, 8) in
  c101_done(kv_snap_read_active(s1, 5230));

// 102: Concurrent pinned rev8 still reads "REV8LIVE" while active=9, then unpin -> pin_count=0
/// Finalize and record assertion result for check c102.
fn c102_done(a:ints) -> ints =
  let ok = (he_rd(a, 4364) == 9 && he_rd(a, 4374) == 0 &&
            snap_eq8(a, 5240, (((82) & 4294967295) | (((69) & 4294967295) << 32)), (((86) & 4294967295) | (((56) & 4294967295) << 32)), (((76) & 4294967295) | (((73) & 4294967295) << 32)), (((86) & 4294967295) | (((69) & 4294967295) << 32))) == 1) ? 1 : 0 in
  rec(a, 102, ok);
/// Execute phase24 HTTP/KV contract check c102.
fn c102(s:ints) -> ints =
  let s1 = kv_snap_read(s, 8, 5240) in
  let s2 = kv_snap_unpin(s1, 8) in
  c102_done(s2);

// Group C: Keep-Alive Pipeline Replay Across rev8->rev9 & Malformed/Oversized Rejections
// 103: Replay PUT /kv X-Req-Id: 701 across rev8->rev9 boundary -> 200, dup=1, seq=1, wal=2, active=9
/// Execute phase24 HTTP/KV contract check c103.
fn c103(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 103, 701, 1, (((1) & 4294967295) | (((2) & 4294967295) << 32)), (((3) & 4294967295) | (((9) & 4294967295) << 32)));

// 104: New PUT /kv X-Req-Id: 703 on rev9 -> 200, dup=0, seq=3, wal=3, active=9
/// Execute phase24 HTTP/KV contract check c104.
fn c104(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3182, 2), 55, 48, 51), 0, 44), 104, 703, 0, (((3) & 4294967295) | (((3) & 4294967295) << 32)), (((3) & 4294967295) | (((9) & 4294967295) << 32)));

// 105: Back-to-back keep-alive replay X-Req-Id: 703 -> 200, dup=1, seq=3, wal=3, dupc=4, active=9
/// Execute phase24 HTTP/KV contract check c105.
fn c105(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 51), 0, 44), 105, 703, 1, (((3) & 4294967295) | (((3) & 4294967295) << 32)), (((4) & 4294967295) | (((9) & 4294967295) << 32)));

// 106: Malformed header (missing colon: "BadHdr\r\n") -> 400, wal unchanged (3)
/// Execute phase24 HTTP/KV contract check c106.
fn c106(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 66, 97), 20, 100, 72, 100, 114) in
  let s3 = p24_p4(s2, 24, 13, 10, 13, 10) in
  hkr_chk_bad_http(http_kv_dispatch(s3, 0, 28), 106, 3);

// 107: Oversized Content-Length: 9999999999 -> 400, wal unchanged (3)
/// Execute phase24 HTTP/KV contract check c107.
fn c107(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 72, 111), 20, 115, 116, 58, 32) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 24, 120, 13, 10, 67), 28, 111, 110, 116, 101), 32, 110, 116, 45, 76) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 36, 101, 110, 103, 116), 40, 104, 58, 32, 57), 44, 57, 57, 57, 57) in
  let s5 = p24_p4(p24_p4(s4, 48, 57, 57, 57, 57), 52, 57, 13, 10, 13) in
  hkr_chk_bad_http(http_kv_dispatch(he_wr(s5, 56, 10), 0, 57), 107, 3);

// 108: Bare LF / missing CRLF line ending in header -> 400, wal unchanged (3)
/// Execute phase24 HTTP/KV contract check c108.
fn c108(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 12, 47, 49, 46, 49), 16, 10, 72, 111, 115), 20, 116, 58, 32, 120) in
  let s3 = p24_p4(s2, 24, 10, 10, 0, 0) in
  hkr_chk_bad_http(http_kv_dispatch(s3, 0, 26), 108, 3);

// ---------------------------------------------------------------------------
// MP-KV4: WAL Compaction/Checkpoint Recovery, Multi-Reader Burst Pinning &
// Adversarial HTTP/1.1 Chunked Transfer-Encoding Smuggling (checks 109..128)
// ---------------------------------------------------------------------------

// Shared multi-callsite helper for chunked-framing validation (returns 0 on valid, <0 on error).
// s[5760]: pos, s[5761]: done, s[5762]: err, s[5763]: chunk_sz, s[5764]: bad_hdr
/// Decode one ASCII hexadecimal character to its numeric value.
fn hex_val(b:int) -> int =
  (b >= 48 && b <= 57) ? (b - 48) :
  (b >= 97 && b <= 102) ? (b - 87) :
  (b >= 65 && b <= 70) ? (b - 55) : -1;

/// Fold one hex digit into a chunked transfer size accumulator.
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

/// Validate chunk header framing and continue parsing chunk body.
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

/// Consume one chunk body byte sequence and validate CRLF terminator.
fn chk_body_step(s:ints, i:int, end:int) -> ints =
  let err = he_rd(s, 5762) in
  let done = he_rd(s, 5761) in
  (err != 0 || done == 2) ? s :
  let pos = he_rd(s, 5760) in
  pos >= end ? he_wr(s, 5762, -5) :
  let s1 = he_wr(he_wr(s, 5761, 0), 5763, 0) in
  let s2 = iterate(chk_parse_sz_step, 16, s1, end) in
  chk_after_chunk_hdr(s2, end);

/// Parse and validate an HTTP/1.1 chunked transfer-encoded body.
fn chk_chunk_body(s:ints, off:int, len:int) -> ints =
  let s0 = he_wr(he_wr(he_wr(he_wr(s, 5760, off), 5761, 0), 5762, 0), 5763, 0) in
  let s1 = iterate(chk_body_step, 8, s0, off + len) in
  let err = he_rd(s1, 5762) in
  let done = he_rd(s1, 5761) in
  (err != 0) ? s1 : (done == 2 ? s1 : he_wr(s1, 5762, -5));

/// Check whether a header slice matches the Transfer-Encoding token.
fn chk_te_match_at(s:ints, pos:int, end:int) -> int =
  (pos + 18 <= end &&
   he_rb(s, pos) == 84 && he_rb(s, pos + 1) == 114 && he_rb(s, pos + 2) == 97 &&
   he_rb(s, pos + 3) == 110 && he_rb(s, pos + 4) == 115 && he_rb(s, pos + 5) == 102 &&
   he_rb(s, pos + 6) == 101 && he_rb(s, pos + 7) == 114 && he_rb(s, pos + 8) == 45 &&
   he_rb(s, pos + 9) == 69 && he_rb(s, pos + 10) == 110 && he_rb(s, pos + 11) == 99 &&
   he_rb(s, pos + 12) == 111 && he_rb(s, pos + 13) == 100 && he_rb(s, pos + 14) == 105 &&
   he_rb(s, pos + 15) == 110 && he_rb(s, pos + 16) == 103 && he_rb(s, pos + 17) == 58) ? 1 : 0;

/// Count Transfer-Encoding header occurrences in one request scan step.
fn chk_te_cnt_step(s:ints, i:int, base:int, end:int) -> ints =
  let m = chk_te_match_at(s, base + i, end) in
  kw_cadd(s, 5764, 1, m);

/// Detect and reject duplicate Transfer-Encoding request headers.
fn chk_dup_te(s:ints, off:int, len:int) -> ints =
  let s0 = he_wr(s, 5764, 0) in
  let s1 = iterate(chk_te_cnt_step, len, s0, off, off + len) in
  he_wr(s1, 5762, he_rd(s1, 5764) > 1 ? -2 : 0);

/// Record result code check for chunked transfer decoding test.
fn chk_rc(a:ints, id:int, exp_err:int) -> ints =
  rec(a, id, he_rd(a, 5762) == exp_err ? 1 : 0);

// Group A: WAL Compaction/Checkpoint Preservation & Mid-Compaction Recovery
// 109: Append 2 compacted checkpoint records (seq=10,11 in epoch=2) at s[5600..] -> 56B
/// Finalize and record assertion result for check c109.
fn c109_done(a:ints) -> ints =
  wal_chk_scan(wal_recover_scan(a, 5600, 56, 8), 109, 1, 0, 2, (((56) & 4294967295) | (((0) & 4294967295) << 32)));
/// Execute phase24 HTTP/KV contract check c109.
fn c109(s:ints) -> ints =
  let s1 = p24_p4(s, 5580, 99, 107, 118, 49) in
  let s2 = wal_append_record(s1, ((5600) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 10, ((5580) & 4294967295) | (((2) & 4294967295) << 32), ((5582) & 4294967295) | (((2) & 4294967295) << 32)) in
  let s3 = p24_p4(s2, 5584, 118, 50, 118, 51) in
  c109_done(wal_append_record(s3, ((5628) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 11, ((5580) & 4294967295) | (((2) & 4294967295) << 32), ((5584) & 4294967295) | (((2) & 4294967295) << 32)));

// 110: Append 3rd record (seq=12) at s[5656..] -> 84B clean recovery
/// Execute phase24 HTTP/KV contract check c110.
fn c110(s:ints) -> ints =
  let s1 = wal_append_record(s, ((5656) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 12, ((5580) & 4294967295) | (((2) & 4294967295) << 32), ((5586) & 4294967295) | (((2) & 4294967295) << 32)) in
  wal_chk_scan(wal_recover_scan(s1, 5600, 84, 8), 110, 1, 0, 3, (((84) & 4294967295) | (((0) & 4294967295) << 32)));

// 111: Mid-compaction torn tail (truncate at 70B inside rec#3) -> preserve seq=10..11 (56B)
/// Execute phase24 HTTP/KV contract check c111.
fn c111(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5600, 70, 8), 111, 1, -7, 2, (((56) & 4294967295) | (((1) & 4294967295) << 32)));

// 112: Mid-compaction bad magic on rec#3 (restore byte) -> fail-closed -1, preserve 56B
/// Finalize and record assertion result for check c112.
fn c112_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -1 &&
            he_rd(a, 1122) == 2 && he_rd(a, 1123) == 56 && he_rd(a, 1129) == 0) ? 1 : 0 in
  rec(he_wr(a, 5656, old_b), 112, ok);
/// Execute phase24 HTTP/KV contract check c112.
fn c112(s:ints) -> ints =
  let old_b = he_rb(s, 5656) in
  c112_done(wal_recover_scan(he_wr(s, 5656, 0), 5600, 84, 8), old_b);

// 113: Mid-compaction CRC corruption on rec#2 (restore byte) -> fail-closed -5, preserve rec#1 (28B)
/// Finalize and record assertion result for check c113.
fn c113_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -5 &&
            he_rd(a, 1122) == 1 && he_rd(a, 1123) == 28 && he_rd(a, 1129) == 0) ? 1 : 0 in
  rec(he_wr(a, 5655, old_b), 113, ok);
/// Execute phase24 HTTP/KV contract check c113.
fn c113(s:ints) -> ints =
  let old_b = he_rb(s, 5655) in
  c113_done(wal_recover_scan(he_wr(s, 5655, old_b ^ 1), 5600, 84, 8), old_b);

// 114: Full compacted WAL recovers cleanly after corruption tests (84B, 3 records)
/// Execute phase24 HTTP/KV contract check c114.
fn c114(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5600, 84, 8), 114, 1, 0, 3, (((84) & 4294967295) | (((0) & 4294967295) << 32)));

// Group B: Multi-Reader Concurrent Snapshot Pinning Across rev8/rev9 During Write Bursts
/// Verify pinned snapshot slot metadata matches expected digest.
fn kv_chk_pin_slot(a:ints, id:int, slot_off:int, exp_cnt:int) -> ints =
  rec(a, id, (he_rd(a, 4375) == 0 && he_rd(a, slot_off) == exp_cnt) ? 1 : 0);

// 115: Double-pin rev9 (slot 0 already has 1 inherited pin from c69 -> 4369 = 3)
/// Execute phase24 HTTP/KV contract check c115.
fn c115(s:ints) -> ints =
  kv_chk_pin_slot(kv_snap_pin(kv_snap_pin(s, 9), 9), 115, 4369, 3);

// 116: Double-pin rev8 (slot 1 -> 4374 = 2)
/// Execute phase24 HTTP/KV contract check c116.
fn c116(s:ints) -> ints =
  kv_chk_pin_slot(kv_snap_pin(kv_snap_pin(s, 8), 8), 116, 4374, 2);

// 117: Burst PUT #1 X-Req-Id: 801 on rev9 -> 200, dup=0, seq=4, wal=4, dupc=4, active=9
/// Execute phase24 HTTP/KV contract check c117.
fn c117(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 56, 48, 49), 0, 44), 117, 801, 0, (((4) & 4294967295) | (((4) & 4294967295) << 32)), (((4) & 4294967295) | (((9) & 4294967295) << 32)));

// 118: Burst PUT #2 X-Req-Id: 802 on rev9 -> 200, dup=0, seq=5, wal=5, dupc=4, active=9
/// Execute phase24 HTTP/KV contract check c118.
fn c118(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3182, 2), 56, 48, 50), 0, 44), 118, 802, 0, (((5) & 4294967295) | (((5) & 4294967295) << 32)), (((4) & 4294967295) | (((9) & 4294967295) << 32)));

// 119: Pinned reader rev8 still sees immutable "REV8LIVE" during write burst (4374=2)
/// Finalize and record assertion result for check c119.
fn c119_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4374) == 2 &&
            snap_eq8(a, 5500, (((82) & 4294967295) | (((69) & 4294967295) << 32)), (((86) & 4294967295) | (((56) & 4294967295) << 32)), (((76) & 4294967295) | (((73) & 4294967295) << 32)), (((86) & 4294967295) | (((69) & 4294967295) << 32))) == 1) ? 1 : 0 in
  rec(a, 119, ok);
/// Execute phase24 HTTP/KV contract check c119.
fn c119(s:ints) -> ints =
  c119_done(kv_snap_read(s, 8, 5500));

// 120: Pinned reader rev9 still sees immutable "REV9PROD" during write burst (4369=3)
/// Finalize and record assertion result for check c120.
fn c120_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4369) == 3 &&
            snap_eq8(a, 5510, (((82) & 4294967295) | (((69) & 4294967295) << 32)), (((86) & 4294967295) | (((57) & 4294967295) << 32)), (((80) & 4294967295) | (((82) & 4294967295) << 32)), (((79) & 4294967295) | (((68) & 4294967295) << 32))) == 1) ? 1 : 0 in
  rec(a, 120, ok);
/// Execute phase24 HTTP/KV contract check c120.
fn c120(s:ints) -> ints =
  c120_done(kv_snap_read(s, 9, 5510));

// 121: Unpin both rev8 and rev9 twice -> rev8 returns to 0, rev9 returns to pre-burst 1
/// Finalize and record assertion result for check c121.
fn c121_done(a:ints) -> ints =
  rec(a, 121, (he_rd(a, 4369) == 1 && he_rd(a, 4374) == 0) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c121.
fn c121(s:ints) -> ints =
  let s1 = kv_snap_unpin(kv_snap_unpin(s, 8), 8) in
  c121_done(kv_snap_unpin(kv_snap_unpin(s1, 9), 9));

// Group C: Adversarial HTTP/1.1 Chunked Transfer-Encoding Smuggling Rejections
// 122: Valid single chunk "5\r\nhello\r\n0\r\n\r\n" (15B) -> 0
/// Execute phase24 HTTP/KV contract check c122.
fn c122(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111), 5528, 13, 10, 48, 13) in
  let s2 = p24_p4(s1, 5532, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 15), 122, 0);

// 123: Valid multi-chunk "2\r\nhi\r\n3\r\nbye\r\n0\r\n\r\n" (20B) -> 0
/// Execute phase24 HTTP/KV contract check c123.
fn c123(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 50, 13, 10, 104), 5524, 105, 13, 10, 51), 5528, 13, 10, 98, 121) in
  let s2 = p24_p4(p24_p4(s1, 5532, 101, 13, 10, 48), 5536, 13, 10, 13, 10) in
  chk_rc(chk_chunk_body(s2, 5520, 20), 123, 0);

// 124: Negative chunk size "-5\r\nhello\r\n0\r\n\r\n" (16B) -> -3
/// Execute phase24 HTTP/KV contract check c124.
fn c124(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 45, 53, 13, 10), 5524, 104, 101, 108, 108), 5528, 111, 13, 10, 48) in
  let s2 = p24_p4(s1, 5532, 13, 10, 13, 10) in
  chk_rc(chk_chunk_body(s2, 5520, 16), 124, -3);

// 125: Overflow chunk size "10000000\r\nx\r\n0\r\n\r\n" (18B) -> -3
/// Execute phase24 HTTP/KV contract check c125.
fn c125(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 49, 48, 48, 48), 5524, 48, 48, 48, 48), 5528, 13, 10, 120, 13) in
  let s2 = p24_p4(p24_p4(s1, 5532, 10, 48, 13, 10), 5536, 13, 10, 0, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 18), 125, -3);

// 126: Missing trailing CRLF after chunk payload "5\r\nhelloXX0\r\n\r\n" (15B) -> -4
/// Execute phase24 HTTP/KV contract check c126.
fn c126(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111), 5528, 88, 88, 48, 13) in
  let s2 = p24_p4(s1, 5532, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 15), 126, -4);

// 127: Missing terminating 0\r\n\r\n "5\r\nhello\r\n" (10B) -> -5
/// Execute phase24 HTTP/KV contract check c127.
fn c127(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111) in
  let s2 = p24_p4(s1, 5528, 13, 10, 0, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 10), 127, -5);

// 128: Duplicate Transfer-Encoding header -> -2 (smuggling guard)
/// Execute phase24 HTTP/KV contract check c128.
fn c128(s:ints) -> ints =
  // "Transfer-Encoding: x\r\nTransfer-Encoding: y\r\n" (44B)
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 84, 114, 97, 110), 5524, 115, 102, 101, 114), 5528, 45, 69, 110, 99) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 5532, 111, 100, 105, 110), 5536, 103, 58, 32, 120), 5540, 13, 10, 84, 114) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 5544, 97, 110, 115, 102), 5548, 101, 114, 45, 69), 5552, 110, 99, 111, 100) in
  let s4 = p24_p4(p24_p4(s3, 5556, 105, 110, 103, 58), 5560, 32, 121, 13, 10) in
  chk_rc(chk_dup_te(s4, 5520, 44), 128, -2);

// ---------------------------------------------------------------------------
// MP-KV5: Tombstone/Overwrite Compaction, HTTP Trailer Smuggling &
// Bounded X-Req-Id Ring-Window Idempotency (checks 129..148)
// ---------------------------------------------------------------------------

// Pure-GS HTTP/1.1 chunk trailer guard (s[6060..6063]: pos, line_len, err, done)
/// Check whether a header line starts with Content-Length prefix.
fn tr_is_prefix_cl(s:ints, p:int, end:int) -> int =
  (p + 15 <= end &&
   he_rb(s, p) == 67 && he_rb(s, p + 1) == 111 && he_rb(s, p + 2) == 110 &&
   he_rb(s, p + 3) == 116 && he_rb(s, p + 4) == 101 && he_rb(s, p + 5) == 110 &&
   he_rb(s, p + 6) == 116 && he_rb(s, p + 7) == 45 && he_rb(s, p + 8) == 76 &&
   he_rb(s, p + 9) == 101 && he_rb(s, p + 10) == 110 && he_rb(s, p + 11) == 103 &&
   he_rb(s, p + 12) == 116 && he_rb(s, p + 13) == 104 && he_rb(s, p + 14) == 58) ? 1 : 0;

/// Check whether a header line starts with Host prefix.
fn tr_is_prefix_host(s:ints, p:int, end:int) -> int =
  (p + 5 <= end &&
   he_rb(s, p) == 72 && he_rb(s, p + 1) == 111 && he_rb(s, p + 2) == 115 &&
   he_rb(s, p + 3) == 116 && he_rb(s, p + 4) == 58) ? 1 : 0;

/// Inspect one HTTP trailer line for forbidden smuggled headers.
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

/// Advance one byte searching for CRLF delimiter in trailers.
fn tr_find_crlf_step(s:ints, i:int, base:int, end:int) -> ints =
  let found = he_rd(s, 6061) in
  let pos = base + i in
  (found != 0 || pos >= end) ? s :
  (pos + 1 < end && he_rb(s, pos) == 13 && he_rb(s, pos + 1) == 10) ?
    he_wr(he_wr(s, 6061, 1), 6060, pos + 2) :
  (he_rb(s, pos) == 10) ?
    he_wr(he_wr(s, 6061, 1), 6062, -5) : s;

/// Find the next CRLF boundary inside the HTTP trailer section.
fn tr_scan_crlf(s:ints, start:int, end:int) -> ints =
  let rem = end - start in
  let cap = rem > 66 ? 66 : rem in
  let s0 = he_wr(s, 6061, 0) in
  let s1 = iterate(tr_find_crlf_step, cap, s0, start, end) in
  let err = he_rd(s1, 6062) in
  let found = he_rd(s1, 6061) in
  err != 0 ? s1 :
  found == 0 ? he_wr(s1, 6062, rem > 66 ? -7 : -5) : s1;

/// Reject forbidden headers inside HTTP/1.1 chunked trailers.
fn chk_trailer_guard(s:ints, off:int, len:int) -> ints =
  let s0 = he_wr(he_wr(he_wr(he_wr(s, 6060, off), 6061, 0), 6062, 0), 6063, 0) in
  let s1 = iterate(tr_line_step, 8, s0, off + len) in
  let err = he_rd(s1, 6062) in
  let done = he_rd(s1, 6063) in
  err != 0 ? s1 : (done != 0 ? s1 : he_wr(s1, 6062, -5));

/// Record result code check for HTTP trailer guard test.
fn tr_chk_rc(a:ints, id:int, exp_err:int) -> ints =
  rec(a, id, he_rd(a, 6062) == exp_err ? 1 : 0);

// Group A: WAL Key-Overwrite & Tombstone Compaction
// Keys/vals at s[5780..]: k1="k1"(5780), k2="k2"(5782), k3="k3"(5784), a1(5786), b1(5788), a2(5790), c1(5792)
// Pre-compaction WAL at s[5800..]: PUT k1=a1 (28B), PUT k2=b1 (28B), PUT k1=a2 (28B), DEL k2 (26B) = 110B
// 129: Pre-compaction recovery -> ok=1, count=4, valid_bytes=110
/// Finalize and record assertion result for check c129.
fn c129_done(a:ints) -> ints =
  wal_chk_scan(wal_recover_scan(a, 5800, 110, 8), 129, 1, 0, 4, (((110) & 4294967295) | (((0) & 4294967295) << 32)));
/// Execute phase24 HTTP/KV contract check c129.
fn c129(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5780, 107, 49, 107, 50), 5784, 107, 51, 97, 49), 5788, 98, 49, 97, 50) in
  let s2 = he_wr(he_wr(s1, 5792, 99), 5793, 49) in
  let s3 = wal_append_record(s2, ((5800) & 4294967295) | (((160) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 1, ((5780) & 4294967295) | (((2) & 4294967295) << 32), ((5786) & 4294967295) | (((2) & 4294967295) << 32)) in
  let s4 = wal_append_record(s3, ((5828) & 4294967295) | (((160) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 2, ((5782) & 4294967295) | (((2) & 4294967295) << 32), ((5788) & 4294967295) | (((2) & 4294967295) << 32)) in
  let s5 = wal_append_record(s4, ((5856) & 4294967295) | (((160) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 3, ((5780) & 4294967295) | (((2) & 4294967295) << 32), ((5790) & 4294967295) | (((2) & 4294967295) << 32)) in
  c129_done(wal_append_record(s5, ((5884) & 4294967295) | (((160) & 4294967295) << 32), ((2) & 4294967295) | (((2) & 4294967295) << 32), 4, ((5782) & 4294967295) | (((2) & 4294967295) << 32), ((5790) & 4294967295) | (((0) & 4294967295) << 32)));

// 130: Compacted WAL at s[5960..] with epoch bump (epoch=3, seq=1): only live PUT k1=a2 (28B)
/// Execute phase24 HTTP/KV contract check c130.
fn c130(s:ints) -> ints =
  let s1 = wal_append_record(s, ((5960) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((3) & 4294967295) << 32), 1, ((5780) & 4294967295) | (((2) & 4294967295) << 32), ((5790) & 4294967295) | (((2) & 4294967295) << 32)) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 28, 8), 130, 1, 0, 1, (((28) & 4294967295) | (((0) & 4294967295) << 32)));

// 131: Append live PUT k3=c1 (epoch=3, seq=2) -> 56B, count=2
/// Execute phase24 HTTP/KV contract check c131.
fn c131(s:ints) -> ints =
  let s1 = wal_append_record(s, ((5988) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((3) & 4294967295) << 32), 2, ((5784) & 4294967295) | (((2) & 4294967295) << 32), ((5792) & 4294967295) | (((2) & 4294967295) << 32)) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 56, 8), 131, 1, 0, 2, (((56) & 4294967295) | (((0) & 4294967295) << 32)));

// 132: Non-monotonic sequence regression (epoch=3, seq=2 repeated) -> fail-closed -2
/// Execute phase24 HTTP/KV contract check c132.
fn c132(s:ints) -> ints =
  let s1 = wal_append_record(s, ((6016) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((3) & 4294967295) << 32), 2, ((5780) & 4294967295) | (((2) & 4294967295) << 32), ((5790) & 4294967295) | (((2) & 4294967295) << 32)) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 84, 8), 132, 0, -2, 2, (((56) & 4294967295) | (((0) & 4294967295) << 32)));

// 133: Epoch regression (epoch=2 after epoch=3) -> fail-closed -3
/// Execute phase24 HTTP/KV contract check c133.
fn c133(s:ints) -> ints =
  let s1 = wal_append_record(s, ((6016) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 9, ((5780) & 4294967295) | (((2) & 4294967295) << 32), ((5790) & 4294967295) | (((2) & 4294967295) << 32)) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 84, 8), 133, 0, -3, 2, (((56) & 4294967295) | (((0) & 4294967295) << 32)));

// 134: Invalid op=9 in WAL record header -> fail-closed -6
/// Execute phase24 HTTP/KV contract check c134.
fn c134(s:ints) -> ints =
  let s1 = wal_append_record(s, ((6016) & 4294967295) | (((128) & 4294967295) << 32), ((1) & 4294967295) | (((3) & 4294967295) << 32), 3, ((5780) & 4294967295) | (((2) & 4294967295) << 32), ((5790) & 4294967295) | (((2) & 4294967295) << 32)) in
  let s2 = he_wr(s1, 6016 + 6, 9) in
  wal_chk_scan(wal_recover_scan(s2, 5960, 84, 8), 134, 0, -6, 2, (((56) & 4294967295) | (((0) & 4294967295) << 32)));

// 135: Clean compacted WAL (56B, 2 live entries) still intact after negative tests
/// Execute phase24 HTTP/KV contract check c135.
fn c135(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5960, 56, 8), 135, 1, 0, 2, (((56) & 4294967295) | (((0) & 4294967295) << 32)));

// Group B: Adversarial HTTP/1.1 Chunked Trailer Smuggling Rejections
// 136: Empty trailer "\r\n" (2B) -> valid (0)
/// Execute phase24 HTTP/KV contract check c136.
fn c136(s:ints) -> ints =
  tr_chk_rc(chk_trailer_guard(he_wr(he_wr(s, 5900, 13), 5901, 10), 5900, 2), 136, 0);

// 137: Safe trailer "X-Sum: ok\r\n\r\n" (13B) -> valid (0)
/// Execute phase24 HTTP/KV contract check c137.
fn c137(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5900, 88, 45, 83, 117), 5904, 109, 58, 32, 111), 5908, 107, 13, 10, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s1, 5912, 10), 5900, 13), 137, 0);

// 138: Forbidden "Content-Length: 5\r\n\r\n" (21B) -> -6
/// Execute phase24 HTTP/KV contract check c138.
fn c138(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5900, 67, 111, 110, 116), 5904, 101, 110, 116, 45), 5908, 76, 101, 110, 103) in
  let s2 = p24_p4(p24_p4(s1, 5912, 116, 104, 58, 32), 5916, 53, 13, 10, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s2, 5920, 10), 5900, 21), 138, -6);

// 139: Forbidden "Transfer-Encoding: x\r\n\r\n" (24B) -> -6
/// Execute phase24 HTTP/KV contract check c139.
fn c139(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5900, 84, 114, 97, 110), 5904, 115, 102, 101, 114), 5908, 45, 69, 110, 99) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 5912, 111, 100, 105, 110), 5916, 103, 58, 32, 120), 5920, 13, 10, 13, 10) in
  tr_chk_rc(chk_trailer_guard(s2, 5900, 24), 139, -6);

// 140: Forbidden "Host: evil\r\n\r\n" (14B) -> -6
/// Execute phase24 HTTP/KV contract check c140.
fn c140(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5900, 72, 111, 115, 116), 5904, 58, 32, 101, 118), 5908, 105, 108, 13, 10) in
  tr_chk_rc(chk_trailer_guard(he_wr(he_wr(s1, 5912, 13), 5913, 10), 5900, 14), 140, -6);

// 141: Oversized trailer line (70 'a' bytes + CRLFCRLF = 74B) -> -7
/// Populate synthetic trailer section buffer for guard testing.
fn tr_fill_a(s:ints, i:int, base:int) -> ints = he_wr(s, base + i, 97);
/// Execute phase24 HTTP/KV contract check c141.
fn c141(s:ints) -> ints =
  let s1 = iterate(tr_fill_a, 70, s, 5900) in
  let s2 = p24_p4(s1, 5970, 13, 10, 13, 10) in
  tr_chk_rc(chk_trailer_guard(s2, 5900, 74), 141, -7);

// 142: Missing terminating CRLFCRLF ("X-Ok: 1\r\n", 9B) -> -5
/// Execute phase24 HTTP/KV contract check c142.
fn c142(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 5900, 88, 45, 79, 107), 5904, 58, 32, 49, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s1, 5908, 10), 5900, 9), 142, -5);

// Group C: Bounded X-Req-Id Ring-Window Idempotency Across rev8/rev9
// 143: Replay X-Req-Id: 701 (from rev8) after burst writes -> dup=1, seq=1, wal=5, dupc=5, active=9
/// Execute phase24 HTTP/KV contract check c143.
fn c143(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 143, 701, 1, (((1) & 4294967295) | (((5) & 4294967295) << 32)), (((5) & 4294967295) | (((9) & 4294967295) << 32)));

// 144: New PUT X-Req-Id: 901 -> dup=0, seq=6, wal=6, dupc=5, active=9
/// Execute phase24 HTTP/KV contract check c144.
fn c144(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 57, 48, 49), 0, 44), 144, 901, 0, (((6) & 4294967295) | (((6) & 4294967295) << 32)), (((5) & 4294967295) | (((9) & 4294967295) << 32)));

// 145: New PUT X-Req-Id: 902 -> dup=0, seq=7, wal=7, dupc=5, active=9
/// Execute phase24 HTTP/KV contract check c145.
fn c145(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3182, 2), 57, 48, 50), 0, 44), 145, 902, 0, (((7) & 4294967295) | (((7) & 4294967295) << 32)), (((5) & 4294967295) | (((9) & 4294967295) << 32)));

// 146: New PUT X-Req-Id: 903 -> dup=0, seq=8, wal=8, dupc=5, active=9
/// Execute phase24 HTTP/KV contract check c146.
fn c146(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 57, 48, 51), 0, 44), 146, 903, 0, (((8) & 4294967295) | (((8) & 4294967295) << 32)), (((5) & 4294967295) | (((9) & 4294967295) << 32)));

// 147: Replay X-Req-Id: 902 -> dup=1, seq=7, wal=8, dupc=6, active=9
/// Execute phase24 HTTP/KV contract check c147.
fn c147(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 57, 48, 50), 0, 44), 147, 902, 1, (((7) & 4294967295) | (((8) & 4294967295) << 32)), (((6) & 4294967295) | (((9) & 4294967295) << 32)));

// 148: Replay X-Req-Id: 802 (from MP-KV4 burst) -> dup=1, seq=5, wal=8, dupc=7, active=9
/// Execute phase24 HTTP/KV contract check c148.
fn c148(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 56, 48, 50), 0, 44), 148, 802, 1, (((5) & 4294967295) | (((8) & 4294967295) << 32)), (((7) & 4294967295) | (((9) & 4294967295) << 32)));

// ---------------------------------------------------------------------------
// MP-KV6: HTTP Smuggling Matrix, Torn-Header Compaction & Snapshot Rollback
// Scratch: s[6100..6599]
// ---------------------------------------------------------------------------

// Helper: write raw ASCII string bytes via p24_p4 blocks or he_wr
/// Verify HTTP/1.1 v6 suite request parsing and framing contract.
fn v6_h1_chk(a:ints, id:int, e_ok:int, e_err:int, e_cl:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok &&
              (e_ok == 0 ? he_rd(a, 1025) == e_err : he_rd(a, 1032) == e_cl)) ? 1 : 0);

// 149: TE before CL -> err=-3
/// Execute phase24 HTTP/KV contract check c149.
fn c149(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 84, 114, 97), 6120, 110, 115, 102, 101) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6124, 114, 45, 69, 110), 6128, 99, 111, 100, 105), 6132, 110, 103, 58, 32) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6136, 99, 104, 117, 110), 6140, 107, 101, 100, 13), 6144, 10, 67, 111, 110) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6148, 116, 101, 110, 116), 6152, 45, 76, 101, 110), 6156, 103, 116, 104, 58) in
  let s6 = p24_p4(p24_p4(s5, 6160, 32, 52, 13, 10), 6164, 13, 10, 0, 0) in
  v6_h1_chk(http1_parse(s6, 6100, 66), 149, 0, -3, 0);

// 150: Duplicate conflicting Content-Length (5 vs 9) -> err=-6
/// Execute phase24 HTTP/KV contract check c150.
fn c150(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 67, 111, 110), 6120, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6124, 45, 76, 101, 110), 6128, 103, 116, 104, 58), 6132, 32, 53, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6136, 67, 111, 110, 116), 6140, 101, 110, 116, 45), 6144, 76, 101, 110, 103) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6148, 116, 104, 58, 32), 6152, 57, 13, 10, 13), 6156, 10, 0, 0, 0) in
  v6_h1_chk(http1_parse(s5, 6100, 57), 150, 0, -6, 0);

// 151: Obfuscated case/OWS TE (tRaNsFeR-eNcOdInG:   ChUnKeD) + CL -> err=-3
/// Execute phase24 HTTP/KV contract check c151.
fn c151(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 116, 82, 97), 6120, 78, 115, 70, 101) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6124, 82, 45, 101, 78), 6128, 99, 79, 100, 73), 6132, 110, 71, 58, 32) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6136, 32, 32, 67, 104), 6140, 85, 110, 75, 101), 6144, 68, 13, 10, 67) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6148, 111, 110, 116, 101), 6152, 110, 116, 45, 76), 6156, 101, 110, 103, 116) in
  let s6 = p24_p4(p24_p4(s5, 6160, 104, 58, 32, 51), 6164, 13, 10, 13, 10) in
  v6_h1_chk(http1_parse(s6, 6100, 68), 151, 0, -3, 0);

// 152: Duplicate identical Content-Length (5 and 5) -> ok=1, cl=5
/// Execute phase24 HTTP/KV contract check c152.
fn c152(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 67, 111, 110), 6120, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6124, 45, 76, 101, 110), 6128, 103, 116, 104, 58), 6132, 32, 53, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6136, 67, 111, 110, 116), 6140, 101, 110, 116, 45), 6144, 76, 101, 110, 103) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6148, 116, 104, 58, 32), 6152, 53, 13, 10, 13), 6156, 10, 0, 0, 0) in
  v6_h1_chk(http1_parse(s5, 6100, 57), 152, 1, 0, 5);

// 153: std_http1_framing_conflict 6-case truth table
/// Execute phase24 HTTP/KV contract check c153.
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
/// Execute phase24 HTTP/KV contract check c154.
fn c154(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6170, 49, 48, 48, 48), 6174, 48, 48, 48, 48), 6178, 48, 13, 10, 0) in
  chk_rc(chk_chunk_body(s1, 6170, 11), 154, -3);

// 155: Premature EOF before terminator 3
// abc
// -> err=-5
/// Execute phase24 HTTP/KV contract check c155.
fn c155(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 6170, 51, 13, 10, 97), 6174, 98, 99, 13, 10) in
  chk_rc(chk_chunk_body(s1, 6170, 8), 155, -5);

// 156: Clean single-chunk body 3
// abc
// 0

// -> err=0
/// Execute phase24 HTTP/KV contract check c156.
fn c156(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6170, 51, 13, 10, 97), 6174, 98, 99, 13, 10), 6178, 48, 13, 10, 13) in
  let a = chk_chunk_body(he_wr(s1, 6182, 10), 6170, 13) in
  rec(a, 156, (he_rd(a, 5762) == 0 && he_rd(a, 5761) == 2) ? 1 : 0);

// Group B: WAL Compaction Torn-Header Recovery (s[6200..6399])
/// Execute one WAL persistence check step for v6 suite.
fn v6_wal_step(s:ints, dst:int, op:int, seq:int, klen:int, vlen:int) -> ints =
  wal_append_record(s, ((dst) & 4294967295) | (((200 - (dst - 6200)) & 4294967295) << 32), ((op) & 4294967295) | (((3) & 4294967295) << 32), seq, ((3072) & 4294967295) | (((klen) & 4294967295) << 32), ((3074) & 4294967295) | (((vlen) & 4294967295) << 32));

// 157: Append 3 records at s[6200..] (28B + 28B + 24B = 80B) & clean scan
/// Execute phase24 HTTP/KV contract check c157.
fn c157(s:ints) -> ints =
  let s0 = v6_wal_step(s, 6200, 1, 1, 2, 2) in
  let p1 = 6200 + he_rd(s0, 1133) in
  let s1 = v6_wal_step(s0, p1, 1, 2, 2, 2) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = he_wr(s1, 6391, p2) in
  let s3 = v6_wal_step(s2, p2, 3, 3, 0, 0) in
  let tot = (p2 + he_rd(s3, 1133)) - 6200 in
  let s4 = he_wr(s3, 6390, tot) in
  wal_chk_scan(wal_recover_scan(s4, 6200, tot, 8), 157, 1, 0, 3, (((tot) & 4294967295) | (((0) & 4294967295) << 32)));

// 158: Corrupted length prefix (klen += 100) in rec 3 -> torn stop at rec 2 (err=-7, cnt=2, torn=1)
/// Execute phase24 HTTP/KV contract check c158.
fn c158(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_k = he_rb(s, p2 + 16) in
  let a = wal_recover_scan(he_wr(s, p2 + 16, old_k + 100), 6200, tot, 8) in
  let r = wal_chk_scan(a, 158, 1, -7, 2, (((p2 - 6200) & 4294967295) | (((1) & 4294967295) << 32))) in
  he_wr(r, p2 + 16, old_k);

// 159: Truncated CRC trailer (tot - 2) -> torn stop at rec 2 (err=-7, cnt=2, torn=1)
/// Execute phase24 HTTP/KV contract check c159.
fn c159(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  wal_chk_scan(wal_recover_scan(s, 6200, tot - 2, 8), 159, 1, -7, 2, (((p2 - 6200) & 4294967295) | (((1) & 4294967295) << 32)));

// 160: Bit-flip in rec 3 CRC trailer -> fail-closed (ok=0, err=-5, cnt=2, torn=0)
/// Execute phase24 HTTP/KV contract check c160.
fn c160(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let tail = 6200 + tot - 1 in
  let old_b = he_rb(s, tail) in
  let a = wal_recover_scan(he_wr(s, tail, old_b ^ 1), 6200, tot, 8) in
  let r = wal_chk_scan(a, 160, 0, -5, 2, (((p2 - 6200) & 4294967295) | (((0) & 4294967295) << 32))) in
  he_wr(r, tail, old_b);

// 161: Partial checkpoint swap (invalid op=9 in rec 3) -> fail-closed (ok=0, err=-6, cnt=2, torn=0)
/// Execute phase24 HTTP/KV contract check c161.
fn c161(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_op = he_rb(s, p2 + 6) in
  let a = wal_recover_scan(he_wr(s, p2 + 6, 9), 6200, tot, 8) in
  let r = wal_chk_scan(a, 161, 0, -6, 2, (((p2 - 6200) & 4294967295) | (((0) & 4294967295) << 32))) in
  he_wr(r, p2 + 6, old_op);

// 162: Corrupted magic byte in rec 3 -> fail-closed (ok=0, err=-1, cnt=2, torn=0)
/// Execute phase24 HTTP/KV contract check c162.
fn c162(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_m = he_rb(s, p2) in
  let a = wal_recover_scan(he_wr(s, p2, old_m ^ 255), 6200, tot, 8) in
  let r = wal_chk_scan(a, 162, 0, -1, 2, (((p2 - 6200) & 4294967295) | (((0) & 4294967295) << 32))) in
  he_wr(r, p2, old_m);

// Group C: Multi-Epoch rev8 -> rev9 -> rollback Snapshot Isolation (s[6400..6499])
// 163: Reset snap, store rev8=v8! (slot 0) & rev9=v9! (slot 1), set active=8
/// Execute phase24 HTTP/KV contract check c163.
fn c163(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 6400, 118, 56, 33, 0), 6404, 118, 57, 33, 0) in
  let s1 = kv_snap_init(s0) in
  let s2 = kv_snap_store_slot(s1, 0, 8, 6400, 3) in
  let s3 = kv_snap_store_slot(s2, 1, 9, 6404, 3) in
  let a = kv_snap_set_active(s3, 8) in
  rec(a, 163, (he_rd(a, 4364) == 8 && he_rd(a, 4369) == 0 && he_rd(a, 4374) == 0) ? 1 : 0);

/// Finalize snapshot verification assertions for v6 suite.
fn v6_snap_done(a:ints, id:int, e_act:int, e_p0:int, e_p1:int) -> ints =
  rec(a, id, (he_rd(a, 4364) == e_act && he_rd(a, 4369) == e_p0 && he_rd(a, 4374) == e_p1) ? 1 : 0);

// 164: Pin 2 concurrent readers on rev8, switch active -> rev9
/// Execute phase24 HTTP/KV contract check c164.
fn c164(s:ints) -> ints =
  v6_snap_done(kv_snap_set_active(kv_snap_pin(kv_snap_pin(s, 8), 8), 9), 164, 9, 2, 0);

// 165: Pin 1 reader on rev9; pinned rev8 reads v8!, active reads v9!
/// Finalize and record assertion result for check c165.
fn c165_done(a:ints) -> ints =
  rec(a, 165, (he_rd(a, 4374) == 1 &&
               he_rb(a, 6410) == 118 && he_rb(a, 6411) == 56 && he_rb(a, 6412) == 33 &&
               he_rb(a, 6420) == 118 && he_rb(a, 6421) == 57 && he_rb(a, 6422) == 33) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c165.
fn c165(s:ints) -> ints =
  c165_done(kv_snap_read_active(kv_snap_read(kv_snap_pin(s, 9), 8, 6410), 6420));

// 166: Rollback active -> rev8; active reads v8!, rev9 pin preserved (1)
/// Finalize and record assertion result for check c166.
fn c166_done(a:ints) -> ints =
  rec(a, 166, (he_rd(a, 4364) == 8 && he_rd(a, 4374) == 1 &&
               he_rb(a, 6430) == 118 && he_rb(a, 6431) == 56 && he_rb(a, 6432) == 33) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c166.
fn c166(s:ints) -> ints =
  c166_done(kv_snap_read_active(kv_snap_set_active(s, 8), 6430));

// 167: Unpin both rev8 readers & rev9 reader -> pin0=0, pin1=0
/// Execute phase24 HTTP/KV contract check c167.
fn c167(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(kv_snap_unpin(kv_snap_unpin(s, 8), 8), 9), 167, 8, 0, 0);

// 168: Unpin underflow guard on rev8 & rev9 -> clamped at 0, active=8
/// Execute phase24 HTTP/KV contract check c168.
fn c168(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(kv_snap_unpin(s, 8), 9), 168, 8, 0, 0);

// ---------------------------------------------------------------------------
// MP-KV7: HTTP/1.1 Keep-Alive Pipeline, Header Limits & Multi-Shard WAL
// Scratch: s[6600..7499]
// ---------------------------------------------------------------------------

/// Fill one synthetic HTTP header byte for v7 keep-alive tests.
fn v7_hdr_fill_step(s:ints, i:int, base:int) -> ints =
  p24_p4(he_wr(s, base + i * 5 + 4, 10), base + i * 5, 88, 58, 49, 13);

/// Verify HTTP/1.1 error response formatting for v7 suite.
fn v7_h1_err(a:ints, id:int, e_ok:int, e_err:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok && he_rd(a, 1025) == e_err) ? 1 : 0);

/// Verify HTTP/1.1 keep-alive connection reuse contract for v7 suite.
fn v7_h1_ka(a:ints, id:int, e_ok:int, e_ver:int, e_ka:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok && he_rd(a, 1027) == e_ver && he_rd(a, 1034) == e_ka) ? 1 : 0);

// 169: Pipelined 2x HTTP/1.1 keep-alive GET requests back-to-back (2x26B = 52B)
/// Finalize secondary assertion result for check c169.
fn c169_done2(a:ints, end1:int) -> ints =
  rec(a, 169, (end1 == 6626 && he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 6652) ? 1 : 0);
/// Continue check c169 assertions after first step.
fn c169_after1(a:ints) -> ints =
  let ok1 = he_rd(a, 1024) in
  let ka1 = he_rd(a, 1034) in
  let end1 = he_rd(a, 1037) in
  (ok1 == 1 && ka1 == 1 && end1 == 6626) ? c169_done2(http1_parse(a, end1, 26), end1) : rec(a, 169, 0);
/// Execute phase24 HTTP/KV contract check c169.
fn c169(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 97, 13, 10) in
  let s3 = he_wr(he_wr(s2, 6624, 13), 6625, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6626, 71, 69, 84, 32), 6630, 47, 32, 72, 84), 6634, 84, 80, 47, 49) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6638, 46, 49, 13, 10), 6642, 72, 111, 115, 116), 6646, 58, 98, 13, 10) in
  let s6 = he_wr(he_wr(s5, 6650, 13), 6651, 10) in
  c169_after1(http1_parse(s6, 6600, 52));

// 170: Pipeline termination via Connection: close -> ok=1, ver=1, ka=0
/// Execute phase24 HTTP/KV contract check c170.
fn c170(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 67, 111, 110, 110), 6620, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6624, 111, 110, 58, 32), 6628, 99, 108, 111, 115), 6632, 101, 13, 10, 13) in
  v7_h1_ka(http1_parse(he_wr(s3, 6636, 10), 6600, 37), 170, 1, 1, 0);

// 171: HTTP/1.0 default keep-alive=0
/// Execute phase24 HTTP/KV contract check c171.
fn c171(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(s1, 6612, 46, 48, 13, 10), 6616, 13, 10, 0, 0) in
  v7_h1_ka(http1_parse(s2, 6600, 18), 171, 1, 0, 0);

// 172: Unterminated header block (missing CRLFCRLF) -> err=-8
/// Execute phase24 HTTP/KV contract check c172.
fn c172(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 97, 0, 0) in
  v7_h1_err(http1_parse(s2, 6600, 22), 172, 0, -8);

// 173: Empty Host header value -> err=-4
/// Execute phase24 HTTP/KV contract check c173.
fn c173(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 32, 13, 10) in
  v7_h1_err(http1_parse(he_wr(he_wr(s2, 6624, 13), 6625, 10), 6600, 26), 173, 0, -4);

// 174: Control byte (0x01) in header name -> err=-4
/// Execute phase24 HTTP/KV contract check c174.
fn c174(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 88, 1, 58, 97), 6620, 13, 10, 13, 10) in
  v7_h1_err(http1_parse(s2, 6600, 24), 174, 0, -4);

// 175: DEL byte (0x7F) in header value -> err=-4
/// Execute phase24 HTTP/KV contract check c175.
fn c175(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 88, 58, 127, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 175, 0, -4);

// 176: Missing colon in header line -> err=-4
/// Execute phase24 HTTP/KV contract check c176.
fn c176(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 66, 97, 100, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 176, 0, -4);

// 177: Empty header name (: val) -> err=-4
/// Execute phase24 HTTP/KV contract check c177.
fn c177(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 58, 32, 97, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 177, 0, -4);

// 178: Header count cap overflow (129 X:1 headers) -> err=-5
/// Execute phase24 HTTP/KV contract check c178.
fn c178(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(s1, 6612, 46, 49, 13, 10) in
  let s3 = iterate(v7_hdr_fill_step, 129, s2, 6616) in
  let s4 = he_wr(he_wr(s3, 6616 + 129 * 5, 13), 6616 + 129 * 5 + 1, 10) in
  v7_h1_err(http1_parse(s4, 6600, 16 + 129 * 5 + 2), 178, 0, -5);

// Group B: Multi-Epoch WAL Compaction, Interleaved Tombstone+Reinsert & Zero-Orphan Pins
/// Execute one WAL operation check for v7 suite.
fn v7_wal_op(s:ints, dst:int, op:int, ep:int, seq:int, klen_vlen:int) -> ints =
  let klen = ((klen_vlen & 4294967295) << 32) >> 32 in
  let vlen = klen_vlen >> 32 in
  wal_append_record(s, ((dst) & 4294967295) | (((200 - (dst - 7000)) & 4294967295) << 32), ((op) & 4294967295) | (((ep) & 4294967295) << 32), seq, ((3072) & 4294967295) | (((klen) & 4294967295) << 32), ((3074) & 4294967295) | (((vlen) & 4294967295) << 32));

// 179: Interleaved PUT + DEL + PUT reinsert at s[7000..] -> 3 recs (put=2, del=1)
/// Finalize and record assertion result for check c179.
fn c179_done(a:ints) -> ints =
  rec(a, 179, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 3 &&
               he_rd(a, 1126) == 2 && he_rd(a, 1127) == 1 && he_rd(a, 1129) == 0) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c179.
fn c179(s:ints) -> ints =
  let s0 = v7_wal_op(s, 7000, 1, 4, 1, (((2) & 4294967295) | (((2) & 4294967295) << 32))) in
  let p1 = 7000 + he_rd(s0, 1133) in
  let s1 = v7_wal_op(s0, p1, 2, 4, 2, (((2) & 4294967295) | (((0) & 4294967295) << 32))) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = v7_wal_op(s1, p2, 1, 4, 3, (((2) & 4294967295) | (((2) & 4294967295) << 32))) in
  let tot = (p2 + he_rd(s2, 1133)) - 7000 in
  c179_done(wal_recover_scan(s2, 7000, tot, 8));

/// Verify idempotent request replay contract for v7 suite.
fn v7_idemp_chk(a:ints, id:int, e_req:int, e_wal:int, e_dupc:int, e_rev:int) -> ints =
  rec(a, id, (he_rd(a, 4273) == e_req && he_rd(a, 4266) == e_wal &&
              he_rd(a, 4270) == e_dupc && he_rd(a, 4260) == e_rev) ? 1 : 0);

// 180: Fresh kv_idemp_init + PUT tx_id=1001 -> wal=1, dupc=0, rev=8
/// Execute phase24 HTTP/KV contract check c180.
fn c180(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 3072, 2, 3074, 2) in
  v7_idemp_chk(kv_idemp_put(s0, 7200, 1001, 5, 8), 180, 1001, 1, 0, 8);

// 181: Duplicate tx_id=1001 replay -> wal=1, dupc=1, rev=8
/// Execute phase24 HTTP/KV contract check c181.
fn c181(s:ints) -> ints =
  v7_idemp_chk(kv_idemp_put(s, 7200, 1001, 5, 8), 181, 1001, 1, 1, 8);

// 182: New tx_id=1002 + immediate replay -> wal=2, dupc=2, rev=8
/// Execute phase24 HTTP/KV contract check c182.
fn c182(s:ints) -> ints =
  v7_idemp_chk(kv_idemp_put(kv_idemp_put(s, 7200, 1002, 5, 8), 7200, 1002, 5, 8), 182, 1002, 2, 2, 8);

// 183: Interleaved replay of tx_id=1001 after 1002 -> wal=2, dupc=3, rev=8
/// Execute phase24 HTTP/KV contract check c183.
fn c183(s:ints) -> ints =
  v7_idemp_chk(kv_idemp_put(s, 7200, 1001, 5, 8), 183, 1001, 2, 3, 8);

// 184: Compacted surviving record PUT (ep=6, seq=1, 28B) at s[7300..] -> clean scan
/// Execute phase24 HTTP/KV contract check c184.
fn c184(s:ints) -> ints =
  let s0 = wal_append_record(s, ((7300) & 4294967295) | (((200) & 4294967295) << 32), ((1) & 4294967295) | (((6) & 4294967295) << 32), 1, ((3072) & 4294967295) | (((2) & 4294967295) << 32), ((3074) & 4294967295) | (((2) & 4294967295) << 32)) in
  let l = he_rd(s0, 1133) in
  wal_chk_scan(wal_recover_scan(he_wr(s0, 7490, l), 7300, l, 8), 184, 1, 0, 1, (((l) & 4294967295) | (((0) & 4294967295) << 32)));

// 185: Partial-page flush (truncate 5B off 1-record WAL) -> torn stop (ok=1, err=-7, cnt=0, torn=1)
/// Execute phase24 HTTP/KV contract check c185.
fn c185(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7300, he_rd(s, 7490) - 5, 8), 185, 1, -7, 0, (((0) & 4294967295) | (((1) & 4294967295) << 32)));

// 186: Append CHECKPOINT (ep=6, seq=2, 24B) after surviving PUT -> cnt=2
/// Execute phase24 HTTP/KV contract check c186.
fn c186(s:ints) -> ints =
  let p1 = 7300 + he_rd(s, 7490) in
  let s0 = wal_append_record(s, ((p1) & 4294967295) | (((100) & 4294967295) << 32), ((3) & 4294967295) | (((6) & 4294967295) << 32), 2, ((3072) & 4294967295) | (((0) & 4294967295) << 32), ((3074) & 4294967295) | (((0) & 4294967295) << 32)) in
  let tot = he_rd(s, 7490) + he_rd(s0, 1133) in
  wal_chk_scan(wal_recover_scan(s0, 7300, tot, 8), 186, 1, 0, 2, (((tot) & 4294967295) | (((0) & 4294967295) << 32)));

// 187: Zero-orphan snapshot refcount lifecycle (rev7 & rev8) -> pin0=0, pin1=0
/// Execute phase24 HTTP/KV contract check c187.
fn c187(s:ints) -> ints =
  let s0 = kv_snap_init(s) in
  let s1 = kv_snap_store_slot(s0, 0, 7, 3072, 4) in
  let s2 = kv_snap_store_slot(s1, 1, 8, 3072, 4) in
  let s3 = kv_snap_pin(kv_snap_pin(s2, 7), 8) in
  let s4 = kv_snap_unpin(kv_snap_unpin(s3, 7), 8) in
  v6_snap_done(kv_snap_set_active(s4, 8), 187, 8, 0, 0);

// 188: Unpin unknown rev=99 fails closed (st=-1), pin0=0, pin1=0, active=8
/// Finalize and record assertion result for check c188.
fn c188_done(a:ints) -> ints =
  rec(a, 188, (he_rd(a, 4375) == -1 && he_rd(a, 4364) == 8 &&
               he_rd(a, 4369) == 0 && he_rd(a, 4374) == 0) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c188.
fn c188(s:ints) -> ints =
  c188_done(kv_snap_unpin(s, 99));

// ---------------------------------------------------------------------------
// MP-KV8: WAL Crash-Recovery, HTTP Pipeline/Expect & Snapshot Atomicity
// Scratch: s[7500..7919]
// ---------------------------------------------------------------------------

// Group A: WAL Truncated-Tail / Corrupt-CRC Crash Recovery & Replay Idempotency
/// Execute one WAL operation check for v8 suite.
fn v8_wal_op(s:ints, dst:int, op:int, ep:int, seq:int, klen_vlen:int) -> ints =
  let klen = ((klen_vlen & 4294967295) << 32) >> 32 in
  let vlen = klen_vlen >> 32 in
  wal_append_record(s, ((dst) & 4294967295) | (((200 - (dst - 7500)) & 4294967295) << 32), ((op) & 4294967295) | (((ep) & 4294967295) << 32), seq, ((3072) & 4294967295) | (((klen) & 4294967295) << 32), ((3074) & 4294967295) | (((vlen) & 4294967295) << 32));

// 189: Append 4 records (PUT ep=7 seq=1..3, CHECKPOINT ep=7 seq=4) at s[7500..]
/// Execute phase24 HTTP/KV contract check c189.
fn c189(s:ints) -> ints =
  let s0 = v8_wal_op(s, 7500, 1, 7, 1, (((2) & 4294967295) | (((2) & 4294967295) << 32))) in
  let p1 = 7500 + he_rd(s0, 1133) in
  let s1 = v8_wal_op(he_wr(s0, 7690, p1), p1, 1, 7, 2, (((2) & 4294967295) | (((2) & 4294967295) << 32))) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = v8_wal_op(he_wr(s1, 7691, p2), p2, 1, 7, 3, (((2) & 4294967295) | (((2) & 4294967295) << 32))) in
  let p3 = p2 + he_rd(s2, 1133) in
  let s3 = v8_wal_op(he_wr(s2, 7692, p3), p3, 3, 7, 4, (((0) & 4294967295) | (((0) & 4294967295) << 32))) in
  let tot = (p3 + he_rd(s3, 1133)) - 7500 in
  let s4 = he_wr(s3, 7693, tot) in
  wal_chk_scan(wal_recover_scan(s4, 7500, tot, 8), 189, 1, 0, 4, (((tot) & 4294967295) | (((0) & 4294967295) << 32)));

// 190: Truncate 3B from rec 4 -> clean torn stop at rec 3 (err=-7, cnt=3, torn=1)
/// Execute phase24 HTTP/KV contract check c190.
fn c190(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7500, he_rd(s, 7693) - 3, 8), 190, 1, -7, 3, (((he_rd(s, 7692) - 7500) & 4294967295) | (((1) & 4294967295) << 32)));

// 191: Truncate rec 4 + 1B of rec 3 -> clean torn stop at rec 2 (err=-7, cnt=2, torn=1)
/// Execute phase24 HTTP/KV contract check c191.
fn c191(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7500, (he_rd(s, 7692) - 7500) - 1, 8), 191, 1, -7, 2, (((he_rd(s, 7691) - 7500) & 4294967295) | (((1) & 4294967295) << 32)));

// 192: Flip 1 bit in rec 2 CRC trailer -> fail-closed (ok=0, err=-5, cnt=1, torn=0)
/// Execute phase24 HTTP/KV contract check c192.
fn c192(s:ints) -> ints =
  let p1 = he_rd(s, 7690) in
  let tail2 = he_rd(s, 7691) - 1 in
  let old_b = he_rb(s, tail2) in
  let a = wal_recover_scan(he_wr(s, tail2, old_b ^ 1), 7500, he_rd(s, 7693), 8) in
  let r = wal_chk_scan(a, 192, 0, -5, 1, (((p1 - 7500) & 4294967295) | (((0) & 4294967295) << 32))) in
  he_wr(r, tail2, old_b);

// 193: Tamper rec 2 version byte (ver=2) -> bad version fail-closed before CRC (ok=0, err=-6, cnt=1, torn=0)
/// Execute phase24 HTTP/KV contract check c193.
fn c193(s:ints) -> ints =
  let p1 = he_rd(s, 7690) in
  let old_v = he_rb(s, p1 + 4) in
  let a = wal_recover_scan(he_wr(s, p1 + 4, 2), 7500, he_rd(s, 7693), 8) in
  let r = wal_chk_scan(a, 193, 0, -6, 1, (((p1 - 7500) & 4294967295) | (((0) & 4294967295) << 32))) in
  he_wr(r, p1 + 4, old_v);

// 194: Fresh idempotent PUT tx_id=2001 + replay -> wal=1, dupc=1, rev=9
/// Execute phase24 HTTP/KV contract check c194.
fn c194(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 3072, 2, 3074, 2) in
  v7_idemp_chk(kv_idemp_put(kv_idemp_put(s0, 7500, 2001, 8, 9), 7500, 2001, 8, 9), 194, 2001, 1, 1, 9);

// 195: Add tx_id=2002, 2003 & replay 2002 -> wal=3, dupc=2, rev=9
/// Execute phase24 HTTP/KV contract check c195.
fn c195(s:ints) -> ints =
  let s1 = kv_idemp_put(kv_idemp_put(s, 7500, 2002, 8, 9), 7500, 2003, 8, 9) in
  v7_idemp_chk(kv_idemp_put(s1, 7500, 2002, 8, 9), 195, 2002, 3, 2, 9);

// Group B: HTTP/1.1 Pipelining, Expect: 100-continue & Oversized Guardrails
/// Build synthetic HTTP GET request for v8 suite checks.
fn v8_get_req(s:ints, off:int, h:int) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, off, 71, 69, 84, 32), off + 4, 47, 32, 72, 84), off + 8, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, off + 12, 46, 49, 13, 10), off + 16, 72, 111, 115, 116), off + 20, 58, h, 13, 10) in
  he_wr(he_wr(s2, off + 24, 13), off + 25, 10);

// 196: 3x pipelined HTTP/1.1 GET requests (3x26B = 78B)
/// Finalize sub-step d3 assertion for check c196.
fn c196_d3(a:ints) -> ints =
  rec(a, 196, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7778) ? 1 : 0);
/// Finalize sub-step d2 assertion for check c196.
fn c196_d2(a:ints) -> ints =
  (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7752) ?
    c196_d3(http1_parse(a, 7752, 26)) : rec(a, 196, 0);
/// Finalize sub-step d1 assertion for check c196.
fn c196_d1(a:ints) -> ints =
  (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7726) ?
    c196_d2(http1_parse(a, 7726, 26)) : rec(a, 196, 0);
/// Execute phase24 HTTP/KV contract check c196.
fn c196(s:ints) -> ints =
  c196_d1(http1_parse(v8_get_req(v8_get_req(v8_get_req(s, 7700, 97), 7726, 98), 7752, 99), 7700, 78));

// 197: Expect: 100-continue with Content-Length: 4 -> ok=1, cl=4
/// Execute phase24 HTTP/KV contract check c197.
fn c197(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 69, 120, 112), 7720, 101, 99, 116, 58) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 32, 49, 48, 48), 7728, 45, 99, 111, 110), 7732, 116, 105, 110, 117) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 101, 13, 10, 67), 7740, 111, 110, 116, 101), 7744, 110, 116, 45, 76) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 101, 110, 103, 116), 7752, 104, 58, 32, 52), 7756, 13, 10, 13, 10) in
  v6_h1_chk(http1_parse(s5, 7700, 60), 197, 1, 0, 4);

// 198: Expect: 100-continue + CL + TE smuggling conflict -> err=-3
/// Execute phase24 HTTP/KV contract check c198.
fn c198(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 69, 120, 112), 7720, 101, 99, 116, 58) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 32, 49, 48, 48), 7728, 45, 99, 111, 110), 7732, 116, 105, 110, 117) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 101, 13, 10, 67), 7740, 111, 110, 116, 101), 7744, 110, 116, 45, 76) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 101, 110, 103, 116), 7752, 104, 58, 32, 52), 7756, 13, 10, 84, 114) in
  let s6 = p24_p4(p24_p4(p24_p4(s5, 7760, 97, 110, 115, 102), 7764, 101, 114, 45, 69), 7768, 110, 99, 111, 100) in
  let s7 = p24_p4(p24_p4(p24_p4(s6, 7772, 105, 110, 103, 58), 7776, 32, 99, 104, 117), 7780, 110, 107, 101, 100) in
  let s8 = p24_p4(s7, 7784, 13, 10, 13, 10) in
  v7_h1_err(http1_parse(s8, 7700, 88), 198, 0, -3);

// 199: Content-Length u32 overflow (999999999999) -> err=-6
/// Execute phase24 HTTP/KV contract check c199.
fn c199(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 57, 57, 57) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 57, 57, 57, 57), 7740, 57, 57, 57, 57), 7744, 57, 13, 10, 13) in
  v7_h1_err(http1_parse(he_wr(s4, 7748, 10), 7700, 49), 199, 0, -6);

// 200: Content-Length non-digit (12a) -> err=-6
/// Execute phase24 HTTP/KV contract check c200.
fn c200(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 49, 50, 97) in
  v7_h1_err(http1_parse(p24_p4(s3, 7736, 13, 10, 13, 10), 7700, 40), 200, 0, -6);

// 201: Oversized truncated chunk header (1000000 CRLF with no body) -> err=-5
/// Execute phase24 HTTP/KV contract check c201.
fn c201(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 7800, 49, 48, 48, 48), 7804, 48, 48, 48, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7808, 10), 7800, 9), 201, -5);

// 202: Malformed request line (BAD CRLF CRLF) -> err=-1
/// Execute phase24 HTTP/KV contract check c202.
fn c202(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 7800, 66, 65, 68, 13), 7804, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s1, 7800, 7), 202, 0, -1);

// Group C: Snapshot Compaction Atomicity & Key-Ordering Parity (s[7840..7919])
// 203: Init snap, store rev8=abcd (slot 0) & rev9=wxyz (slot 1), set active=8
/// Execute phase24 HTTP/KV contract check c203.
fn c203(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7840, 97, 98, 99, 100), 7844, 119, 120, 121, 122) in
  let s1 = kv_snap_store_slot(kv_snap_store_slot(kv_snap_init(s0), 0, 8, 7840, 4), 1, 9, 7844, 4) in
  v6_snap_done(kv_snap_set_active(s1, 8), 203, 8, 0, 0);

// 204: Parity between kv_snap_read(8) and kv_snap_read_active -> exact abcd
/// Finalize and record assertion result for check c204.
fn c204_done(a:ints) -> ints =
  rec(a, 204, (he_rb(a, 7850) == he_rb(a, 7860) && he_rb(a, 7851) == he_rb(a, 7861) &&
               he_rb(a, 7852) == he_rb(a, 7862) && he_rb(a, 7853) == he_rb(a, 7863) &&
               he_rb(a, 7850) == 97) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c204.
fn c204(s:ints) -> ints =
  c204_done(kv_snap_read_active(kv_snap_read(s, 8, 7850), 7860));

// 205: Pin rev8, switch active -> rev9; pinned reads abcd, active reads wxyz
/// Finalize and record assertion result for check c205.
fn c205_done(a:ints) -> ints =
  rec(a, 205, (he_rd(a, 4364) == 9 && he_rd(a, 4369) == 1 &&
               he_rb(a, 7850) == 97 && he_rb(a, 7853) == 100 &&
               he_rb(a, 7860) == 119 && he_rb(a, 7863) == 122) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c205.
fn c205(s:ints) -> ints =
  c205_done(kv_snap_read_active(kv_snap_read(kv_snap_set_active(kv_snap_pin(s, 8), 9), 8, 7850), 7860));

// 206: Read nonexistent snapshot rev=42 -> st=-1, active=9, pin0=1
/// Finalize and record assertion result for check c206.
fn c206_done(a:ints) -> ints =
  rec(a, 206, (he_rd(a, 4375) == -1 && he_rd(a, 4364) == 9 && he_rd(a, 4369) == 1) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c206.
fn c206(s:ints) -> ints =
  c206_done(kv_snap_read(s, 42, 7870));

// 207: Compacted WAL key-ordering parity (key a < key b)
/// Finalize and record assertion result for check c207.
fn c207_done(a:ints, p1:int) -> ints =
  rec(a, 207, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 2 &&
               he_rd(a, 1126) == 2 && he_rb(a, 7880 + 20) < he_rb(a, p1 + 20)) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c207.
fn c207(s:ints) -> ints =
  let s0 = p24_p4(s, 7876, 97, 98, 49, 50) in
  let s1 = wal_append_record(s0, ((7880) & 4294967295) | (((100) & 4294967295) << 32), ((1) & 4294967295) | (((8) & 4294967295) << 32), 1, ((7876) & 4294967295) | (((1) & 4294967295) << 32), ((7878) & 4294967295) | (((1) & 4294967295) << 32)) in
  let p1 = 7880 + he_rd(s1, 1133) in
  let s2 = wal_append_record(s1, ((p1) & 4294967295) | (((100) & 4294967295) << 32), ((1) & 4294967295) | (((8) & 4294967295) << 32), 2, ((7877) & 4294967295) | (((1) & 4294967295) << 32), ((7879) & 4294967295) | (((1) & 4294967295) << 32)) in
  let tot = (p1 + he_rd(s2, 1133)) - 7880 in
  c207_done(wal_recover_scan(s2, 7880, tot, 8), p1);

// 208: Unpin rev8 -> zero-orphan final state (active=9, pin0=0, pin1=0)
/// Execute phase24 HTTP/KV contract check c208.
fn c208(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(s, 8), 208, 9, 0, 0);

// ---------------------------------------------------------------------------
// MP-KV9: Universal WAL Snapshot/Replay for Servers & Games (209..228)
// Scratch: s[7500..7919]
// ---------------------------------------------------------------------------

// Group A: Snapshot Version-Tag Check & Fail-Closed Migration Guard (209..215)
/// Finalize migration assertions for v9 suite.
fn v9_mig_done(a:ints, id:int, ok_zero:int, exp_active:int) -> ints =
  let err = he_rd(a, 4920) in
  let ok = (ok_zero != 0 ? (err == 0) : (err != 0)) && he_rd(a, 4364) == exp_active ? 1 : 0 in
  rec(a, id, ok);

// 209: Store valid server/game save snapshot rev=10 (slot 0, 8B: "GS01"+100,200,0,0), active=10
/// Execute phase24 HTTP/KV contract check c209.
fn c209(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7520, 71, 83, 48, 49), 7524, 100, 200, 0, 0) in
  let s1 = kv_snap_store_slot(kv_snap_init(s0), 0, 10, 7520, 8) in
  v6_snap_done(kv_snap_set_active(s1, 10), 209, 10, 0, 0);

// 210: Prepare candidate rev=11 (valid payload "GS02"+120,250,1,0 at 7530, bad-ver copy "GS09" at 7540)
// Set manifest to valid rev=11 CRC/FNV/len=8, attempt migrate with bad-ver snapshot -> fail-closed, active=10
/// Continue check c210 assertions after migration step.
fn c210_after_mig(a:ints) -> ints =
  v9_mig_done(a, 210, 0, 10);
/// Continue check c210 assertions after digest step.
fn c210_after_hash(s:ints) -> ints =
  let s1 = kv_mig_set_manifest(s, 8, he_rd(s, 7550), he_rd(s, 7551), he_rd(s, 7552), he_rd(s, 7553)) in
  c210_after_mig(kv_migrate_activate(s1, 1, 11, 7540, 8));
/// Execute phase24 HTTP/KV contract check c210.
fn c210(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7530, 71, 83, 48, 50), 7534, 120, 250, 1, 0) in
  let s1 = p24_p4(p24_p4(s0, 7540, 71, 83, 48, 57), 7544, 120, 250, 1, 0) in
  let s2 = wal_crc32c(s1, 7530, 8, 7550, 7551) in
  c210_after_hash(wal_fnv1a(s2, 7530, 8, 7552, 7553));

// 211: Live state after rejected incompatible migration is completely uncorrupted (rev=10 "GS01"+100,200)
/// Finalize and record assertion result for check c211.
fn c211_done(a:ints) -> ints =
  rec(a, 211, (he_rd(a, 4364) == 10 && he_rb(a, 7560) == 71 && he_rb(a, 7563) == 49 &&
               he_rb(a, 7564) == 100 && he_rb(a, 7565) == 200) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c211.
fn c211(s:ints) -> ints =
  c211_done(kv_snap_read_active(s, 7560));

// 212: Game-state save with wrong length (cand_len=6 != exp_len=8) -> rejected, active=10
/// Execute phase24 HTTP/KV contract check c212.
fn c212(s:ints) -> ints =
  v9_mig_done(kv_migrate_activate(s, 1, 11, 7530, 6), 212, 0, 10);

// 213: Game-state save with 1-bit payload corruption (wrong CRC) -> rejected, active=10
/// Verify state restore invariant for check c213.
fn c213_restore(a:ints, old_b:int) -> ints =
  he_wr(v9_mig_done(a, 213, 0, 10), 7534, old_b);
/// Execute phase24 HTTP/KV contract check c213.
fn c213(s:ints) -> ints =
  let old_b = he_rb(s, 7534) in
  c213_restore(kv_migrate_activate(he_wr(s, 7534, old_b ^ 1), 1, 11, 7530, 8), old_b);

// 214: Valid compatible migration rev=10 -> rev=11 (matching manifest) -> active=11, err=0
/// Execute phase24 HTTP/KV contract check c214.
fn c214(s:ints) -> ints =
  v9_mig_done(kv_migrate_activate(s, 1, 11, 7530, 8), 214, 1, 11);

// 215: Read back active migrated save rev=11 -> exact "GS02"+120,250,1,0
/// Finalize and record assertion result for check c215.
fn c215_done(a:ints) -> ints =
  rec(a, 215, (he_rd(a, 4364) == 11 && he_rb(a, 7570) == 71 && he_rb(a, 7573) == 50 &&
               he_rb(a, 7574) == 120 && he_rb(a, 7575) == 250 && he_rb(a, 7576) == 1) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c215.
fn c215(s:ints) -> ints =
  c215_done(kv_snap_read_active(s, 7570));

// Group B: Monotonic Sequence Replay Gap Detection & Idempotency (216..222)
// Returns code in s[7890]: 1=applied, 2=duplicate-noop, -1=gap-rejected; next_seq in s[7891]
/// Execute one WAL replay verification step for v9 suite.
fn v9_replay_step(s:ints, incoming_seq:int) -> ints =
  let exp_seq = he_rd(s, 7891) in
  let code = incoming_seq == exp_seq ? 1 : (incoming_seq < exp_seq ? 2 : -1) in
  let nxt = incoming_seq == exp_seq ? exp_seq + 1 : exp_seq in
  he_wr(he_wr(s, 7890, code), 7891, nxt);

/// Verify deterministic WAL replay state matches expected snapshot.
fn v9_replay_chk(a:ints, id:int, exp_code:int, exp_next:int) -> ints =
  rec(a, id, (he_rd(a, 7890) == exp_code && he_rd(a, 7891) == exp_next) ? 1 : 0);

// 216: Append 3 monotonic game/KV WAL records (ep=10, seq=1..3) & scan -> ok=1, err=0, cnt=3
/// Execute phase24 HTTP/KV contract check c216.
fn c216(s:ints) -> ints =
  let s0 = p24_p4(s, 7600, 103, 49, 118, 49) in
  let s1 = wal_append_record(s0, ((7604) & 4294967295) | (((160) & 4294967295) << 32), ((1) & 4294967295) | (((10) & 4294967295) << 32), 1, ((7600) & 4294967295) | (((2) & 4294967295) << 32), ((7602) & 4294967295) | (((2) & 4294967295) << 32)) in
  let p1 = 7604 + he_rd(s1, 1133) in
  let s2 = wal_append_record(s1, ((p1) & 4294967295) | (((160 - (p1 - 7604)) & 4294967295) << 32), ((1) & 4294967295) | (((10) & 4294967295) << 32), 2, ((7600) & 4294967295) | (((2) & 4294967295) << 32), ((7602) & 4294967295) | (((2) & 4294967295) << 32)) in
  let p2 = p1 + he_rd(s2, 1133) in
  let s3 = wal_append_record(s2, ((p2) & 4294967295) | (((160 - (p2 - 7604)) & 4294967295) << 32), ((1) & 4294967295) | (((10) & 4294967295) << 32), 3, ((7600) & 4294967295) | (((2) & 4294967295) << 32), ((7602) & 4294967295) | (((2) & 4294967295) << 32)) in
  let tot = (p2 + he_rd(s3, 1133)) - 7604 in
  let s4 = he_wr(s3, 7891, 1) in
  wal_chk_scan(wal_recover_scan(s4, 7604, tot, 8), 216, 1, 0, 3, (((tot) & 4294967295) | (((0) & 4294967295) << 32)));

// 217: Replay seq=1 on exp=1 -> applied (code=1, next=2)
/// Execute phase24 HTTP/KV contract check c217.
fn c217(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 1), 217, 1, 2);

// 218: Replay seq=2 on exp=2 -> applied (code=1, next=3)
/// Execute phase24 HTTP/KV contract check c218.
fn c218(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 2), 218, 1, 3);

// 219: Duplicate replay seq=1 on exp=3 -> idempotent noop (code=2, next=3)
/// Execute phase24 HTTP/KV contract check c219.
fn c219(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 1), 219, 2, 3);

// 220: Duplicate replay seq=2 on exp=3 -> idempotent noop (code=2, next=3)
/// Execute phase24 HTTP/KV contract check c220.
fn c220(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 2), 220, 2, 3);

// 221: Gap replay seq=5 on exp=3 (missing seq=3,4) -> fail-closed rejected (code=-1, next=3)
/// Execute phase24 HTTP/KV contract check c221.
fn c221(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 5), 221, -1, 3);

// 222: WAL idempotent PUT req_id=3001 replayed 3x -> wal=1, dupc=2, seq=1, rev=11
/// Execute phase24 HTTP/KV contract check c222.
fn c222(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 7600, 2, 7602, 2) in
  let s1 = kv_idemp_put(kv_idemp_put(s0, 7604, 3001, 10, 11), 7604, 3001, 10, 11) in
  v7_idemp_chk(kv_idemp_put(s1, 7604, 3001, 10, 11), 222, 3001, 1, 2, 11);

// Group C: HTTP/1.1 Connection close/keep-alive Reset & CL/TE Conflict 400 (223..228)
/// Verify HTTP/1.1 keep-alive framing check for v9 suite.
fn v9_h1_ka_chk(a:ints, id:int, exp_ok:int, exp_ka:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == exp_ok && he_rd(a, 1034) == exp_ka) ? 1 : 0);

// 223: GET / HTTP/1.1 with Connection: close -> ok=1, keepalive=0
/// Execute phase24 HTTP/KV contract check c223.
fn c223(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 111, 110, 58, 32), 7728, 99, 108, 111, 115), 7732, 101, 13, 10, 13) in
  v9_h1_ka_chk(http1_parse(he_wr(s3, 7736, 10), 7700, 37), 223, 1, 0);

// 224: GET / HTTP/1.1 with Connection: keep-alive after close -> state resets to ok=1, ka=1
/// Execute phase24 HTTP/KV contract check c224.
fn c224(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 111, 110, 58, 32), 7728, 107, 101, 101, 112), 7732, 45, 97, 108, 105) in
  let s4 = p24_p4(p24_p4(s3, 7736, 118, 101, 13, 10), 7740, 13, 10, 0, 0) in
  v9_h1_ka_chk(http1_parse(s4, 7700, 42), 224, 1, 1);

// 225: GET / HTTP/1.1 with Connection: close after keep-alive -> ok=1, ka=0
/// Execute phase24 HTTP/KV contract check c225.
fn c225(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 111, 110, 58, 32), 7728, 99, 108, 111, 115), 7732, 101, 13, 10, 13) in
  v9_h1_ka_chk(http1_parse(he_wr(s3, 7736, 10), 7700, 37), 225, 1, 0);

// 226: POST / HTTP/1.1 CL: 4 + TE: chunked -> framing conflict err=-3 (HTTP 400)
/// Execute phase24 HTTP/KV contract check c226.
fn c226(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 52, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 84, 114, 97, 110), 7740, 115, 102, 101, 114), 7744, 45, 69, 110, 99) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 111, 100, 105, 110), 7752, 103, 58, 32, 99), 7756, 104, 117, 110, 107) in
  let s6 = p24_p4(p24_p4(s5, 7760, 101, 100, 13, 10), 7764, 13, 10, 0, 0) in
  v7_h1_err(http1_parse(s6, 7700, 66), 226, 0, -3);

// 227: POST / HTTP/1.1 TE: chunked + CL: 4 (reversed order) -> framing conflict err=-3 (HTTP 400)
/// Execute phase24 HTTP/KV contract check c227.
fn c227(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 84, 114, 97), 7720, 110, 115, 102, 101) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 114, 45, 69, 110), 7728, 99, 111, 100, 105), 7732, 110, 103, 58, 32) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 99, 104, 117, 110), 7740, 107, 101, 100, 13), 7744, 10, 67, 111, 110) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 116, 101, 110, 116), 7752, 45, 76, 101, 110), 7756, 103, 116, 104, 58) in
  let s6 = p24_p4(p24_p4(s5, 7760, 32, 52, 13, 10), 7764, 13, 10, 0, 0) in
  v7_h1_err(http1_parse(s6, 7700, 66), 227, 0, -3);

// 228: Clean POST / HTTP/1.1 CL: 4 + Connection: keep-alive after conflict -> ok=1, ka=1, cl=4
/// Finalize and record assertion result for check c228.
fn c228_done(a:ints) -> ints =
  rec(a, 228, (he_rd(a, 1024) == 1 && he_rd(a, 1025) == 0 && he_rd(a, 1034) == 1 && he_rd(a, 1032) == 4) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c228.
fn c228(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 52, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 67, 111, 110, 110), 7740, 101, 99, 116, 105), 7744, 111, 110, 58, 32) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 107, 101, 101, 112), 7752, 45, 97, 108, 105), 7756, 118, 101, 13, 10) in
  c228_done(http1_parse(p24_p4(s5, 7760, 13, 10, 0, 0), 7700, 62));

// ---------------------------------------------------------------------------
// MP-KV10: Chunked Transfer, Multi-Segment WAL Rollover & Replay Isolation (229..248)
// Scratch: s[7500..7899]
// ---------------------------------------------------------------------------

// Group A: Chunked Transfer-Encoding Boundary & Fail-Closed Rejections (229..235)
// 229: Valid empty chunked body "0\r\n\r\n" (5B) -> err=0
/// Execute phase24 HTTP/KV contract check c229.
fn c229(s:ints) -> ints =
  let s1 = p24_p4(s, 7500, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7504, 10), 7500, 5), 229, 0);

// 230: Valid 2-chunk body "3\r\nabc\r\n1\r\nz\r\n0\r\n\r\n" (19B) -> err=0
/// Execute phase24 HTTP/KV contract check c230.
fn c230(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7500, 51, 13, 10, 97), 7504, 98, 99, 13, 10), 7508, 49, 13, 10, 122) in
  let s2 = p24_p4(p24_p4(s1, 7512, 13, 10, 48, 13), 7516, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 7500, 19), 230, 0);

// 231: Malformed hex size "Z\r\nabc\r\n0\r\n\r\n" (13B) -> err=-3
/// Execute phase24 HTTP/KV contract check c231.
fn c231(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7500, 90, 13, 10, 97), 7504, 98, 99, 13, 10), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 231, -3);

// 232: Missing LF after size "3\rXabc\r\n0\r\n\r\n" (13B) -> err=-3
/// Execute phase24 HTTP/KV contract check c232.
fn c232(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7500, 51, 13, 88, 97), 7504, 98, 99, 13, 10), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 232, -3);

// 233: Missing CRLF after chunk payload "3\r\nabcXX0\r\n\r\n" (13B) -> err=-4
/// Execute phase24 HTTP/KV contract check c233.
fn c233(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7500, 51, 13, 10, 97), 7504, 98, 99, 88, 88), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 233, -4);

// 234: Oversized hex chunk size "10000000\r\n" (10B, >16777215) -> err=-3
/// Execute phase24 HTTP/KV contract check c234.
fn c234(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 7500, 49, 48, 48, 48), 7504, 48, 48, 48, 48) in
  chk_rc(chk_chunk_body(he_wr(he_wr(s1, 7508, 13), 7509, 10), 7500, 10), 234, -3);

// 235: Truncated terminator "0\r\n" (3B, missing final CRLF) -> err=-5
/// Execute phase24 HTTP/KV contract check c235.
fn c235(s:ints) -> ints =
  let s1 = he_wr(he_wr(he_wr(s, 7500, 48), 7501, 13), 7502, 10) in
  chk_rc(chk_chunk_body(s1, 7500, 3), 235, -5);

// Group B: Multi-Segment WAL Rollover & Checkpoint Truncation Safety (236..242)
// Seg 1 at s[7600..], metadata at 7580..7583 (p1, p2, tot1, tot2)
/// Execute phase24 HTTP/KV contract check c236.
fn c236(s:ints) -> ints =
  let s0 = p24_p4(s, 7590, 107, 49, 118, 49) in
  let s1 = wal_append_record(s0, ((7600) & 4294967295) | (((96) & 4294967295) << 32), ((1) & 4294967295) | (((1) & 4294967295) << 32), 1, ((7590) & 4294967295) | (((2) & 4294967295) << 32), ((7592) & 4294967295) | (((2) & 4294967295) << 32)) in
  let p1 = 7600 + he_rd(s1, 1133) in
  let s2 = wal_append_record(he_wr(s1, 7580, p1), ((p1) & 4294967295) | (((96 - (p1 - 7600)) & 4294967295) << 32), ((1) & 4294967295) | (((1) & 4294967295) << 32), 2, ((7590) & 4294967295) | (((2) & 4294967295) << 32), ((7592) & 4294967295) | (((2) & 4294967295) << 32)) in
  let p2 = p1 + he_rd(s2, 1133) in
  let s3 = wal_append_record(he_wr(s2, 7581, p2), ((p2) & 4294967295) | (((96 - (p2 - 7600)) & 4294967295) << 32), ((3) & 4294967295) | (((1) & 4294967295) << 32), 3, ((0) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32)) in
  let tot1 = (p2 + he_rd(s3, 1133)) - 7600 in
  wal_chk_scan(wal_recover_scan(he_wr(s3, 7582, tot1), 7600, tot1, 8), 236, 1, 0, 3, (((tot1) & 4294967295) | (((0) & 4294967295) << 32)));

// 237: Seg 2 (post-rollover) at s[7700..]: append 2 uncheckpointed tail PUTs (ep=2, seq=4..5)
/// Execute phase24 HTTP/KV contract check c237.
fn c237(s:ints) -> ints =
  let s1 = wal_append_record(s, ((7700) & 4294967295) | (((96) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 4, ((7590) & 4294967295) | (((2) & 4294967295) << 32), ((7592) & 4294967295) | (((2) & 4294967295) << 32)) in
  let q1 = 7700 + he_rd(s1, 1133) in
  let s2 = wal_append_record(he_wr(s1, 7584, q1), ((q1) & 4294967295) | (((96 - (q1 - 7700)) & 4294967295) << 32), ((1) & 4294967295) | (((2) & 4294967295) << 32), 5, ((7590) & 4294967295) | (((2) & 4294967295) << 32), ((7592) & 4294967295) | (((2) & 4294967295) << 32)) in
  let tot2 = (q1 + he_rd(s2, 1133)) - 7700 in
  wal_chk_scan(wal_recover_scan(he_wr(s2, 7583, tot2), 7700, tot2, 8), 237, 1, 0, 2, (((tot2) & 4294967295) | (((0) & 4294967295) << 32)));

// 238: After dropping seg 1 post-checkpoint, seg 2 uncheckpointed tail (seq=4,5) survives
/// Execute phase24 HTTP/KV contract check c238.
fn c238(s:ints) -> ints =
  let tot2 = he_rd(s, 7583) in
  wal_chk_scan(wal_recover_scan(s, 7700, tot2, 8), 238, 1, 0, 2, (((tot2) & 4294967295) | (((0) & 4294967295) << 32)));

// 239: Corrupt last byte of seg 1 checkpoint record -> fail-closed (ok=0, err=-5, cnt=2)
/// Finalize and record assertion result for check c239.
fn c239_done(a:ints, off:int, old_b:int) -> ints =
  he_wr(wal_chk_scan(a, 239, 0, -5, 2, (((he_rd(a, 7581) - 7600) & 4294967295) | (((0) & 4294967295) << 32))), off, old_b);
/// Execute phase24 HTTP/KV contract check c239.
fn c239(s:ints) -> ints =
  let off = 7600 + he_rd(s, 7582) - 1 in
  let old_b = he_rb(s, off) in
  c239_done(wal_recover_scan(he_wr(s, off, old_b ^ 1), 7600, he_rd(s, 7582), 8), off, old_b);

// 240: Seg 2 with 4B torn tail on record 5 -> clean torn stop keeps record 4 (err=-7, cnt=1, torn=1)
/// Execute phase24 HTTP/KV contract check c240.
fn c240(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7700, he_rd(s, 7583) - 4, 8), 240, 1, -7, 1, (((he_rd(s, 7584) - 7700) & 4294967295) | (((1) & 4294967295) << 32)));

// 241: Rollover idempotent PUT req_id=4001 (seg1) & req_id=4002 (seg2) -> wal=2, dupc=0
/// Execute phase24 HTTP/KV contract check c241.
fn c241(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 7590, 2, 7592, 2) in
  let s1 = kv_idemp_put(s0, 7600, 4001, 1, 12) in
  v7_idemp_chk(kv_idemp_put(s1, 7600, 4002, 2, 12), 241, 4002, 2, 0, 12);

// 242: Replay req_id=4001 + req_id=4002 post-rollover -> wal=2, dupc=2 (zero duplicate replay)
/// Execute phase24 HTTP/KV contract check c242.
fn c242(s:ints) -> ints =
  let s1 = kv_idemp_put(s, 7600, 4001, 1, 12) in
  v7_idemp_chk(kv_idemp_put(s1, 7600, 4002, 2, 12), 242, 4002, 2, 2, 12);

// Group C: Cross-Namespace / Dual-Consumer KV Key-Prefix Isolation (243..248)
// 243: Store Namespace A (rev=20, "A:k=100\0") in slot 0 & Namespace B (rev=21, "B:k=250\0") in slot 1
/// Execute phase24 HTTP/KV contract check c243.
fn c243(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7800, 65, 58, 107, 61), 7804, 100, 0, 0, 0) in
  let s1 = p24_p4(p24_p4(s0, 7810, 66, 58, 107, 61), 7814, 250, 0, 0, 0) in
  let s2 = kv_snap_store_slot(kv_snap_store_slot(kv_snap_init(s1), 0, 20, 7800, 8), 1, 21, 7810, 8) in
  v6_snap_done(kv_snap_set_active(s2, 20), 243, 20, 0, 0);

// 244: Overwrite Namespace A (slot 0 -> "A:k=199\0") -> Namespace B (slot 1) remains "B:k=250\0"
/// Finalize and record assertion result for check c244.
fn c244_done(a:ints) -> ints =
  rec(a, 244, (he_rb(a, 7830) == 66 && he_rb(a, 7834) == 250) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c244.
fn c244(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7820, 65, 58, 107, 61), 7824, 199, 0, 0, 0) in
  c244_done(kv_snap_read(kv_snap_store_slot(s0, 0, 20, 7820, 8), 21, 7830));

// 245: Pin Namespace A (rev=20) while switching active to Namespace B (rev=21)
/// Execute phase24 HTTP/KV contract check c245.
fn c245(s:ints) -> ints =
  v6_snap_done(kv_snap_set_active(kv_snap_pin(s, 20), 21), 245, 21, 1, 0);

// 246: Read pinned A (rev=20) and active B (rev=21) -> exact isolation ('A'/199 vs 'B'/250)
/// Finalize and record assertion result for check c246.
fn c246_done(a:ints) -> ints =
  rec(a, 246, (he_rb(a, 7840) == 65 && he_rb(a, 7844) == 199 &&
               he_rb(a, 7850) == 66 && he_rb(a, 7854) == 250) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c246.
fn c246(s:ints) -> ints =
  c246_done(kv_snap_read_active(kv_snap_read(s, 20, 7840), 7850));

// 247: Distinct key-prefix CRC-32C isolation ("A:hp" != "B:hp")
/// Finalize and record assertion result for check c247.
fn c247_done(a:ints) -> ints =
  rec(a, 247, (he_rd(a, 7870) != he_rd(a, 7872) || he_rd(a, 7871) != he_rd(a, 7873)) ? 1 : 0);
/// Execute phase24 HTTP/KV contract check c247.
fn c247(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7860, 65, 58, 104, 112), 7864, 66, 58, 104, 112) in
  c247_done(wal_crc32c(wal_crc32c(s0, 7860, 4, 7870, 7871), 7864, 4, 7872, 7873));

// 248: Unpin Namespace A (rev=20) -> zero-orphan final state (active=21, pin0=0, pin1=0)
/// Execute phase24 HTTP/KV contract check c248.
fn c248(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(s, 20), 248, 21, 0, 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
/// Accumulate checksum word over gate result buffer.
fn w23_phase24_http_kv_gate_95669b_sum_step(s:ints, i:int, base:int, dst:int) -> ints =
  he_wr(s, dst, he_rd(s, dst) + he_rd(s, base + i));

/// Run HTTP/1.1 contract check batch A.
fn run_h1_a(s:ints) -> ints = c08(c07(c06(c05(c04(c03(c02(c01(s))))))));
/// Run HTTP/1.1 contract check batch B.
fn run_h1_b(s:ints) -> ints = c16(c15(c14(c13(c12(c11(c10(c09(s))))))));
/// Run WebSocket framing and upgrade contract check batch.
fn run_ws(s:ints) -> ints   = c24(c23(c22(c21(c20(c19(c17_18(s)))))));
/// Run HTTP/2 framing and HPACK contract check batch.
fn run_h2(s:ints) -> ints   = c32(c31(c30(c29(c28(c27(c26(c25(s))))))));
/// Run KV/WAL persistence and recovery contract check batch.
fn run_wal(s:ints) -> ints  = c44(c43(c42(c41(c40(c39(c38(c34_37(c33(s)))))))));
/// Run idempotency key and replay guard contract check batch.
fn run_idemp(s:ints) -> ints = c52(c51(c50(c49(c48(c47(c46(c45(s))))))));
/// Execute snapshot verification batch for phase24 gate.
fn w23_phase24_http_kv_gate_95669b_run_snap(s:ints) -> ints  = c60(c59(c58(c57(c56(c55(c54(c53(s))))))));
/// Run KV schema migration contract check batch.
fn run_mig(s:ints) -> ints   = c68(c67(c66(c65(c64(c63(c62(c61(s))))))));
/// Run end-to-end HTTP-to-KV check batch A.
fn run_e2e_a(s:ints) -> ints = c76(c75(c74(c73(c72(c71(c70(c69(s))))))));
/// Run end-to-end HTTP-to-KV check batch B.
fn run_e2e_b(s:ints) -> ints = c84(c83(c82(c81(c80(c79(c78(c77(s))))))));
/// Run end-to-end HTTP-to-KV check batch C.
fn run_e2e_c(s:ints) -> ints = c88(c87(c86(c85(s))));
/// Run phase24 regression suite v3 batch A.
fn run_v3_a(s:ints) -> ints  = c94(c93(c92(c91(c90(c89(s))))));
/// Run phase24 regression suite v3 batch B.
fn run_v3_b(s:ints) -> ints  = c102(c101(c100(c99(c98(c97(c96(c95(s))))))));
/// Run phase24 regression suite v3 batch C.
fn run_v3_c(s:ints) -> ints  = c108(c107(c106(c105(c104(c103(s))))));
/// Run phase24 regression suite v4 batch A.
fn run_v4_a(s:ints) -> ints  = c114(c113(c112(c111(c110(c109(s))))));
/// Run phase24 regression suite v4 batch B.
fn run_v4_b(s:ints) -> ints  = c121(c120(c119(c118(c117(c116(c115(s)))))));
/// Run phase24 regression suite v4 batch C.
fn run_v4_c(s:ints) -> ints  = c128(c127(c126(c125(c124(c123(c122(s)))))));
/// Run phase24 regression suite v5 batch A.
fn run_v5_a(s:ints) -> ints  = c135(c134(c133(c132(c131(c130(c129(s)))))));
/// Run phase24 regression suite v5 batch B.
fn run_v5_b(s:ints) -> ints  = c142(c141(c140(c139(c138(c137(c136(s)))))));
/// Run phase24 regression suite v5 batch C.
fn run_v5_c(s:ints) -> ints  = c148(c147(c146(c145(c144(c143(s))))));
/// Run phase24 regression suite v6 batch A.
fn run_v6_a(s:ints) -> ints  = c156(c155(c154(c153(c152(c151(c150(c149(s))))))));
/// Run phase24 regression suite v6 batch B.
fn run_v6_b(s:ints) -> ints  = c162(c161(c160(c159(c158(c157(s))))));
/// Run phase24 regression suite v6 batch C.
fn run_v6_c(s:ints) -> ints  = c168(c167(c166(c165(c164(c163(s))))));
/// Run phase24 regression suite v7 batch A.
fn run_v7_a(s:ints) -> ints  = c173(c172(c171(c170(c169(s)))));
/// Run phase24 regression suite v7 batch B.
fn run_v7_b(s:ints) -> ints  = c178(c177(c176(c175(c174(s)))));
/// Run phase24 regression suite v7 batch C.
fn run_v7_c(s:ints) -> ints  = c183(c182(c181(c180(c179(s)))));
/// Run phase24 regression suite v7 batch D.
fn run_v7_d(s:ints) -> ints  = c188(c187(c186(c185(c184(s)))));
/// Run phase24 regression suite v8 batch A.
fn run_v8_a(s:ints) -> ints  = c195(c194(c193(c192(c191(c190(c189(s)))))));
/// Run phase24 regression suite v8 batch B.
fn run_v8_b(s:ints) -> ints  = c202(c201(c200(c199(c198(c197(c196(s)))))));
/// Run phase24 regression suite v8 batch C.
fn run_v8_c(s:ints) -> ints  = c208(c207(c206(c205(c204(c203(s))))));
/// Run phase24 regression suite v9 batch A.
fn run_v9_a(s:ints) -> ints  = c215(c214(c213(c212(c211(c210(c209(s)))))));
/// Run phase24 regression suite v9 batch B.
fn run_v9_b(s:ints) -> ints  = c222(c221(c220(c219(c218(c217(c216(s)))))));
/// Run phase24 regression suite v9 batch C.
fn run_v9_c(s:ints) -> ints  = c228(c227(c226(c225(c224(c223(s))))));
/// Run phase24 regression suite v10 batch A.
fn run_v10_a(s:ints) -> ints = c235(c234(c233(c232(c231(c230(c229(s)))))));
/// Run phase24 regression suite v10 batch B.
fn run_v10_b(s:ints) -> ints = c242(c241(c240(c239(c238(c237(c236(s)))))));
/// Run phase24 regression suite v10 batch C.
fn run_v10_c(s:ints) -> ints = c248(c247(c246(c245(c244(c243(s))))));

/// Write final phase24 gate summary header, counts, and magic word.
fn finish(s:ints) -> ints =
  let s1 = iterate(w23_phase24_http_kv_gate_95669b_sum_step, 32, he_wr(s, 1598, 0), 7944, 1598) in
  let s2 = iterate(w23_phase24_http_kv_gate_95669b_sum_step, 216, he_wr(s1, 1597, 0), 7976, 1597) in
  let http_ok = he_rd(s2, 1598) == 32 ? 1 : 0 in
  let kv_ok = he_rd(s2, 1597) == 216 ? 1 : 0 in
  let passed = he_rd(s2, 1598) + he_rd(s2, 1597) in
  let ok = (passed == 248 && http_ok == 1 && kv_ok == 1) ? 1 : 0 in
  he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s2,
    7936, ok), 7937, passed), 7938, 248), 7940, http_ok), 7941, kv_ok), 7942, 1), 7943, 1345467463);

/// Entry point executing all phase24 HTTP and KV contract suites.
effect(pure) fn main(s:ints) -> ints =
  let s0 = he_zero_range(s, 7936, 256) in
  let s1 = run_h1_b(run_h1_a(s0)) in
  let s2 = run_h2(run_ws(s1)) in
  let s3 = run_idemp(run_wal(s2)) in
  let s4 = run_mig(w23_phase24_http_kv_gate_95669b_run_snap(s3)) in
  let s5 = run_e2e_c(run_e2e_b(run_e2e_a(s4))) in
  let s6 = run_v3_c(run_v3_b(run_v3_a(s5))) in
  let s7 = run_v4_c(run_v4_b(run_v4_a(s6))) in
  let s8 = run_v5_c(run_v5_b(run_v5_a(s7))) in
  let s9 = run_v6_c(run_v6_b(run_v6_a(s8))) in
  let s10 = run_v7_d(run_v7_c(run_v7_b(run_v7_a(s9)))) in
  let s11 = run_v8_c(run_v8_b(run_v8_a(s10))) in
  let s12 = run_v9_c(run_v9_b(run_v9_a(s11))) in
  let s13 = run_v10_c(run_v10_b(run_v10_a(s12))) in
  finish(s13);
