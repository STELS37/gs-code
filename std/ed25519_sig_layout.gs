// std/ed25519_sig_layout.gs — RFC 8032 Ed25519 Signature & Canonical S<L Bounds Contract (Pure-GS)
// Validates exact 32-byte pubkey, 64-byte signature, and top-byte S[31] canonicality guard.

import std/hdr_status
fn ed25519_max_top_byte() -> int = 16; // L < 2^252 + 27742317777372353535851937790883648493 => S[31] <= 0x10

fn ed25519_validate_layout(pk_len: int, sig_len: int, s_top_byte: int, s_is_zero: bool) -> int =
  pk_len != gs_c_32() ? gs_hdr_err1() :
  (sig_len != gs_c_64() ? gs_hdr_err2() :
  (s_is_zero ? gs_hdr_err4() :
  (s_top_byte < 0 || s_top_byte > ed25519_max_top_byte() ? gs_hdr_err3() : gs_hdr_ok())));
