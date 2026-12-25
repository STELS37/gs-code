// std/mpls_label.gs — RFC 3032 MPLS 32-Bit Shim Header Contract (Pure-GS)
// Decodes label [31:12], TC [11:9], BoS [8], TTL [7:0]; rejects TTL==0 and reserved labels 4..15.

import std/hdr_status
fn mpls_label(shim: int) -> int = (shim >> 12) & 1048575;
fn mpls_ttl(shim: int) -> int = shim & 255;
fn mpls_bos(shim: int) -> int = (shim >> 8) & 1;

fn mpls_validate_shim(shim: int) -> int =
  mpls_ttl(shim) == 0 ? gs_hdr_err1() :
  (mpls_label(shim) >= 4 && mpls_label(shim) <= 15 ? gs_hdr_err2() : gs_hdr_ok());
