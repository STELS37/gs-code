// Canonical GS Standard Library: std/asn1_der (ABI v1)
// X.690 DER strict definite-length TLV parser/validator contracts (zero heap, depth<=16).
import std/bits

fn std_asn1_der_max_depth() -> int = 16;
fn std_asn1_der_is_constructed(tag:int) -> int = (tag & 32) != 0 ? 1 : 0;
fn std_asn1_der_len_is_short(len_byte:int) -> int = (len_byte >= 0 && len_byte <= 127) ? 1 : 0;
fn std_asn1_der_len_is_indefinite(len_byte:int) -> int = len_byte == 128 ? 1 : 0;
