// std/ikev2_hdr.gs — RFC 7296 IKEv2 28-Byte Header Contract (Pure-GS)
// Validates version==0x20 (32), exchange_type in 34..37 (SA_INIT/AUTH/CREATE_CHILD/INFO),
// and msg_len >= 28 (<= avail).

fn ikev2_hdr_len() -> int = 28;
fn ikev2_ok() -> int = 0;
fn ikev2_err_ver() -> int = -1;
fn ikev2_err_exch() -> int = -2;
fn ikev2_err_len() -> int = -3;

fn ikev2_validate(ver: int, exch_type: int, msg_len: int, avail: int) -> int =
  ver != 32 ? ikev2_err_ver() :
  ((exch_type < 34 || exch_type > 37) ? ikev2_err_exch() :
  ((msg_len < ikev2_hdr_len() || msg_len > avail) ? ikev2_err_len() : ikev2_ok()));
