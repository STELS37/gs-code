// std/fnv1a.gs — FNV-1a 32-bit & 64-bit hash contract (S1-native pure GS, RFC 9923)
// offset32=0x811c9dc5 (2166136261), prime32=0x01000193 (16777619), max_len=16777216.

fn fnv1a_32_offset() -> int = 2166136261;
fn fnv1a_32_prime() -> int = 16777619;
fn fnv1a_max_len() -> int = 16777216;

fn fnv1a_len_ok(n: int) -> int =
  (n >= 0 && n <= fnv1a_max_len()) ? 1 : 0;
