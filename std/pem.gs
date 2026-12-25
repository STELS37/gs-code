// Canonical GS Standard Library: std/pem (ABI v1)
// RFC 7468 strict PEM armor header/footer & Base64 body contracts (reuses std/base64).
import std/base64

fn std_pem_max_label_len() -> int = 64;
fn std_pem_max_body_bytes() -> int = 65536;
fn std_pem_label_len_ok(n:int) -> int = (n >= 1 && n <= 64) ? 1 : 0;
