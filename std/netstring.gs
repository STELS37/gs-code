// Canonical GS Standard Library: std/netstring (ABI v1)
// djb Netstrings canonical <len>:<bytes>, framing contracts (zero heap, strict bounds).
import std/math

fn std_netstring_max_payload() -> int = 65536;
fn std_netstring_len_ok(n:int) -> int = (n >= 0 && n <= std_netstring_max_payload()) ? 1 : 0;
