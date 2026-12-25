// std/ed25519_sig_layout.gs — RFC 8032 Ed25519 Signature & Canonical S<L Bounds Contract (Pure-GS)
// Validates exact 32-byte pubkey, 64-byte signature, and top-byte S[31] canonicality guard.

fn ed25519_pk_len() -> int = 32;
fn ed25519_sig_len() -> int = 64;
fn ed25519_r_len() -> int = 32;
fn ed25519_s_len() -> int = 32;
fn ed25519_max_top_byte() -> int = 16; // L < 2^252 + 27742317777372353535851937790883648493 => S[31] <= 0x10

fn ed25519_ok() -> int = 0;
fn ed25519_err_pk_len() -> int = -1;
fn ed25519_err_sig_len() -> int = -2;
fn ed25519_err_malleable() -> int = -3;
fn ed25519_err_zero() -> int = -4;

fn ed25519_validate_layout(pk_len: int, sig_len: int, s_top_byte: int, s_is_zero: bool) -> int =
  pk_len != ed25519_pk_len() ? ed25519_err_pk_len() :
  (sig_len != ed25519_sig_len() ? ed25519_err_sig_len() :
  (s_is_zero ? ed25519_err_zero() :
  (s_top_byte < 0 || s_top_byte > ed25519_max_top_byte() ? ed25519_err_malleable() : ed25519_ok())));
