// std/murmur3.gs — MurmurHash3 x86-32 hash contract (S1-native pure GS)
// c1=0xcc9e2d51 (3432918353), c2=0x1b873593 (461845907), max_len=16777216.

fn murmur3_32_c1() -> int = 3432918353;
fn murmur3_32_c2() -> int = 461845907;
fn murmur3_max_len() -> int = 16777216;

fn murmur3_len_ok(n: int) -> int =
  (n >= 0 && n <= murmur3_max_len()) ? 1 : 0;
