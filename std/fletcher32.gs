// std/fletcher32.gs — Fletcher-32 checksum contract & step kernel (S1-native pure GS)
// mod=65535, max_len=16777216, KAT("abcde")=0xF04FC729 (4031760169).

fn fletcher32_mod() -> int = 65535;
fn fletcher32_max_len() -> int = 16777216;
fn fletcher32_kat_abcde() -> int = 4031760169;

fn fletcher32_len_ok(n: int) -> int =
  (n >= 0 && n <= fletcher32_max_len()) ? 1 : 0;

fn fletcher32_step_s1(s1: int, word16: int) -> int =
  (s1 + (word16 & 65535)) % 65535;

fn fletcher32_step_s2(s2: int, s1: int) -> int =
  (s2 + s1) % 65535;

fn fletcher32_pack(s1: int, s2: int) -> int =
  ((s2 & 65535) << 16) | (s1 & 65535);
