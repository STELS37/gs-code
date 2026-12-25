// std/socks5_handshake.gs — RFC 1928 SOCKS5 Greeting & Request Framing Contract (Pure-GS)
// Validates version==5, nmethods 1..255, CMD (1=CONNECT,2=BIND,3=UDP), ATYP (1/3/4) addr length.

import std/hdr_status
fn socks5_ver() -> int = 5;

fn socks5_validate_greeting(ver: int, nmethods: int, avail: int) -> int =
  ver != socks5_ver() ? gs_hdr_err1() :
  (nmethods < 1 || nmethods > 255 ? gs_hdr_err5() :
  (avail < 2 + nmethods ? gs_hdr_err5() : gs_hdr_ok()));

fn socks5_validate_request(ver: int, cmd: int, rsv: int, atyp: int, addr_len: int) -> int =
  ver != socks5_ver() ? gs_hdr_err1() :
  (cmd < 1 || cmd > 3 ? gs_hdr_err2() :
  (rsv != 0 ? gs_hdr_err3() :
  (atyp == 1 ? (addr_len == 4 ? gs_hdr_ok() : gs_hdr_err5()) :
  (atyp == 4 ? (addr_len == 16 ? gs_hdr_ok() : gs_hdr_err5()) :
  (atyp == 3 ? (addr_len >= 1 && addr_len <= 255 ? gs_hdr_ok() : gs_hdr_err5()) : gs_hdr_err4())))));
