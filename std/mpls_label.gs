// std/mpls_label.gs — RFC 3032 MPLS 32-Bit Shim Header Contract (Pure-GS)
// Decodes label [31:12], TC [11:9], BoS [8], TTL [7:0]; rejects TTL==0 and reserved labels 4..15.

fn mpls_ok() -> int = 0;
fn mpls_err_ttl() -> int = -1;
fn mpls_err_label() -> int = -2;

fn mpls_label(shim: int) -> int = (shim >> 12) & 1048575;
fn mpls_ttl(shim: int) -> int = shim & 255;
fn mpls_bos(shim: int) -> int = (shim >> 8) & 1;

fn mpls_validate_shim(shim: int) -> int =
  mpls_ttl(shim) == 0 ? mpls_err_ttl() :
  (mpls_label(shim) >= 4 && mpls_label(shim) <= 15 ? mpls_err_label() : mpls_ok());
