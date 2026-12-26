// Canonical GS Standard Library: std/checksum (ABI v1)
// Transitive stdlib module built on top of std/math.
import "std/math.gs"
/// [checksum] std checksum pair. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn std_checksum_pair(a:int, b:int) -> int =
  let h0 = std_mix_hash(7, a) in
  let h1 = std_mix_hash(h0, b) in
  std_clamp(h1, 0, 2147483646);
