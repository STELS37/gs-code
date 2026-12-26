// Canonical GS Standard Library: std/binary (ABI v1)
// Scalar contract facade matching src/selfhost/binary.gs (no duplicated engine).
import "std/math.gs"

/// [binary] std binary block bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_binary_block_bytes() -> int = 65536;
/// [binary] std binary header bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_binary_header_bytes() -> int = 120;

/// [binary] std binary blocks. Params: (n). Returns: int (negative/non-zero signals contract error).
fn std_binary_blocks(n:int) -> int =
  let safe = std_max(0, n) in
  safe == 0 ? 0 : ((safe + 65535) / 65536);

/// [binary] std binary physical bytes. Params: (n). Returns: int (negative/non-zero signals contract error).
fn std_binary_physical_bytes(n:int) -> int =
  std_binary_header_bytes() + std_binary_blocks(n) * (std_binary_block_bytes() + 16);
