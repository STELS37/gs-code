// Canonical GS Standard Library: std/binary (ABI v1)
// Scalar contract facade matching src/selfhost/binary.gs (no duplicated engine).
import std/math

fn std_binary_block_bytes() -> int = 65536;
fn std_binary_tag_bytes() -> int = 16;
fn std_binary_header_bytes() -> int = 120;

fn std_binary_blocks(n:int) -> int =
  let safe = std_max(0, n) in
  safe == 0 ? 0 : ((safe + 65535) / 65536);

fn std_binary_physical_bytes(n:int) -> int =
  std_binary_header_bytes() + std_binary_blocks(n) * (std_binary_block_bytes() + std_binary_tag_bytes());
