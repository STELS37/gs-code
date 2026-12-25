// std/socks5_handshake.gs — RFC 1928 SOCKS5 Greeting & Request Framing Contract (Pure-GS)
// Validates version==5, nmethods 1..255, CMD (1=CONNECT,2=BIND,3=UDP), ATYP (1/3/4) addr length.

fn socks5_ver() -> int = 5;
fn socks5_ok() -> int = 0;
fn socks5_err_ver() -> int = -1;
fn socks5_err_cmd() -> int = -2;
fn socks5_err_rsv() -> int = -3;
fn socks5_err_atyp() -> int = -4;
fn socks5_err_len() -> int = -5;

fn socks5_validate_greeting(ver: int, nmethods: int, avail: int) -> int =
  ver != socks5_ver() ? socks5_err_ver() :
  (nmethods < 1 || nmethods > 255 ? socks5_err_len() :
  (avail < 2 + nmethods ? socks5_err_len() : socks5_ok()));

fn socks5_validate_request(ver: int, cmd: int, rsv: int, atyp: int, addr_len: int) -> int =
  ver != socks5_ver() ? socks5_err_ver() :
  (cmd < 1 || cmd > 3 ? socks5_err_cmd() :
  (rsv != 0 ? socks5_err_rsv() :
  (atyp == 1 ? (addr_len == 4 ? socks5_ok() : socks5_err_len()) :
  (atyp == 4 ? (addr_len == 16 ? socks5_ok() : socks5_err_len()) :
  (atyp == 3 ? (addr_len >= 1 && addr_len <= 255 ? socks5_ok() : socks5_err_len()) : socks5_err_atyp())))));
