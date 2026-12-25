import std/hdr_status
import std/hkdf
// std/tls13_key_schedule.gs — RFC 8446 TLS 1.3 HkdfLabel & Schedule Layout Contract (Pure-GS)
// Enforces label<=255, context<=255, out_len<=64, and "tls13 " prefix framing over std/hkdf.

fn tls13ks_prefix_len() -> int = 6; // "tls13 "
fn tls13ks_max_label() -> int = 249; // 255 - 6
fn tls13ks_max_ctx() -> int = 255;
fn tls13ks_max_out() -> int = 64;

fn tls13ks_ok() -> int = 0;
fn tls13ks_label_wire_bytes(label_len: int, ctx_len: int, out_len: int) -> int =
  out_len < 1 || out_len > tls13ks_max_out() ? gs_hdr_err3() :
  (label_len < 1 || label_len > tls13ks_max_label() ? gs_hdr_err1() :
  (ctx_len < 0 || ctx_len > tls13ks_max_ctx() ? gs_hdr_err2() :
   2 + 1 + tls13ks_prefix_len() + label_len + 1 + ctx_len));
