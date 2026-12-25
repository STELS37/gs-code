// std/fletcher32.gs — Fletcher-32 checksum contract (S1-native pure GS)
// mod=65535, max_len=16777216.

fn fletcher32_mod() -> int = 65535;
fn fletcher32_max_len() -> int = 16777216;

fn fletcher32_len_ok(n: int) -> int =
  (n >= 0 && n <= fletcher32_max_len()) ? 1 : 0;
