// Consolidated pure-GS domain module: std/net_rpc_extra.gs
// Members: std/postgres.gs, std/redis_resp2.gs, std/rtsp_status.gs, std/socks5_handshake.gs, std/websocket.gs, std/websocket_frame.gs

// === begin std/postgres.gs ===
// Canonical GS Standard Library: std/postgres (ABI v1)
// Scalar contract facade matching src/stdlib/postgres_bundle.gs (no duplicated engine).
import std/hdr_status
import std/binary

fn std_pg_arena_words(desc_count:int) -> int =
  gs_c_32() + std_max(0, desc_count) * gs_c_10();
// === end std/postgres.gs ===

// === begin std/redis_resp2.gs ===
// std/redis_resp2.gs — Redis RESP2 Wire Prefix & Bounded Length Contract (Pure-GS)
// Validates type prefix (+ - : $ *), bulk string len in [-1..536870912], array len in [-1..1048576].

import std/hdr_status
fn resp2_max_bulk() -> int = 536870912; // 512 MiB

fn resp2_valid_prefix(ch: int) -> bool =
  ch == 43 || ch == 45 || ch == 58 || ch == 36 || ch == 42;

fn resp2_validate_prefix(ch: int) -> int =
  resp2_valid_prefix(ch) ? gs_hdr_ok() : gs_hdr_err1();

fn resp2_validate_bulk_len(len: int) -> int =
  len < -1 || len > resp2_max_bulk() ? gs_hdr_err2() : gs_hdr_ok();

fn resp2_validate_array_len(len: int) -> int =
  len < -1 || len > 1048576 ? gs_hdr_err3() : gs_hdr_ok();
// === end std/redis_resp2.gs ===

// === begin std/rtsp_status.gs ===
// std/rtsp_status.gs — RFC 2326/7826 RTSP Status-Line Contract (Pure-GS)
// Validates version code in {10=1.0, 20=2.0}, status code in 100..599, cseq >= 0.

import std/hdr_status
fn rtsp_status_validate(ver_code: int, status_code: int, cseq: int) -> int =
  (ver_code != 10 && ver_code != 20) ? gs_hdr_err1() :
  ((status_code < 100 || status_code > 599) ? gs_hdr_err2() :
  (cseq < 0 ? gs_hdr_err3() : gs_hdr_ok()));
// === end std/rtsp_status.gs ===

// === begin std/socks5_handshake.gs ===
// std/socks5_handshake.gs — RFC 1928 SOCKS5 Greeting & Request Framing Contract (Pure-GS)
// Validates version==5, nmethods 1..255, CMD (1=CONNECT,2=BIND,3=UDP), ATYP (1/3/4) addr length.

import std/hdr_status
fn socks5_validate_greeting(ver: int, nmethods: int, avail: int) -> int =
  ver != gs_c_5() ? gs_hdr_err1() :
  (nmethods < 1 || nmethods > 255 ? gs_hdr_err5() :
  (avail < 2 + nmethods ? gs_hdr_err5() : gs_hdr_ok()));

fn socks5_validate_request(ver: int, cmd: int, rsv: int, atyp: int, addr_len: int) -> int =
  ver != gs_c_5() ? gs_hdr_err1() :
  (cmd < 1 || cmd > 3 ? gs_hdr_err2() :
  (rsv != 0 ? gs_hdr_err3() :
  (atyp == 1 ? (addr_len == 4 ? gs_hdr_ok() : gs_hdr_err5()) :
  (atyp == 4 ? (addr_len == 16 ? gs_hdr_ok() : gs_hdr_err5()) :
  (atyp == 3 ? (addr_len >= 1 && addr_len <= 255 ? gs_hdr_ok() : gs_hdr_err5()) : gs_hdr_err4())))));
// === end std/socks5_handshake.gs ===

// === begin std/websocket.gs ===
// Canonical GS Standard Library: std/websocket (ABI v1)
// Scalar contract facade matching src/stdlib/ws_bundle.gs (no duplicated engine).
import std/hdr_status
import std/http

fn std_ws_err_protocol() -> int = 1002;
fn std_ws_err_utf8() -> int = 1007;
fn std_ws_err_capacity() -> int = 1009;

fn std_ws_arena_words(max_msg_bytes:int) -> int =
  gs_c_64() + ((std_max(0, max_msg_bytes) + 3) / 4);
// === end std/websocket.gs ===

// === begin std/websocket_frame.gs ===
import std/hdr_status
import std/websocket
// std/websocket_frame.gs — RFC 6455 WebSocket Frame Header & Masking Contract (Pure-GS)
// Enforces RSV==0, valid opcode, control frame payload<=125 & FIN==1, client->server MUST mask.

fn wsf_is_control(opcode: int) -> bool = opcode >= 8;
fn wsf_valid_opcode(opcode: int) -> bool =
  opcode == 0 || opcode == 1 || opcode == 2 || opcode == 8 || opcode == 9 || opcode == 10;

fn wsf_validate_header(fin: int, rsv: int, opcode: int, masked: int,
                       payload_len: int, from_client: bool, max_payload: int) -> int =
  rsv != 0 ? -1 :
  (!wsf_valid_opcode(opcode) ? -2 :
  (wsf_is_control(opcode) && (fin == 0 || payload_len > 125) ? -3 :
  (from_client && masked == 0 ? -4 :
  (!from_client && masked != 0 ? -4 :
  (payload_len < 0 || payload_len > max_payload ? gs_hdr_err5() : 0)))));

fn wsf_wire_header_len(payload_len: int, masked: int) -> int =
  payload_len < 0 ? gs_hdr_err5() :
  2 + (payload_len <= 125 ? 0 : (payload_len <= 65535 ? 2 : 8)) + (masked != 0 ? 4 : 0);
// === end std/websocket_frame.gs ===
