// Canonical GS Standard Library: std/cbor (ABI v1)
// RFC 8949 deterministic CBOR core contracts (uint/nint/bstr/tstr/array/map/bool/null).
import std/bits

fn std_cbor_major(b:int) -> int = (b >> 5) & 7;
fn std_cbor_ai(b:int) -> int = b & 31;
fn std_cbor_true() -> int = 245;
fn std_cbor_false() -> int = 244;
fn std_cbor_null() -> int = 246;
fn std_cbor_err_ok() -> int = 0;
fn std_cbor_err_truncated() -> int = 1;
fn std_cbor_err_noncanonical() -> int = 2;
fn std_cbor_err_trailing() -> int = 3;
fn std_cbor_err_indefinite() -> int = 4;
