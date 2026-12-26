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

effect(mmap)
/// [binary] std bin get u16 le. Params: (b, o). Returns: int (unsigned 16-bit LE value).
fn std_bin_get_u16_le(b:int, o:int) -> int =
  buf_u64(b, o) & 65535;

effect(mmap)
/// [binary] std bin get u32 le. Params: (b, o). Returns: int (unsigned 32-bit LE value).
fn std_bin_get_u32_le(b:int, o:int) -> int =
  buf_u64(b, o) & 4294967295;

effect(mmap)
/// [binary] std bin put u32 le. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u32_le(b:int, o:int, v:int) -> int =
  let w = buf_u64(b, o) in
  let nw = (w & -4294967296) | (v & 4294967295) in
  buf_set_u64(b, o, nw) & 0;

/// [binary] std bin bswap32. Params: (x). Returns: int (byte-swapped unsigned 32-bit value, constant-time).
fn std_bin_bswap32(x:int) -> int =
  ((x & 255) << 24) | ((x & 65280) << 8) | ((x >> 8) & 65280) | ((x >> 24) & 255);

effect(mmap)
/// [binary] std bin get u32 be. Params: (b, o). Returns: int (unsigned 32-bit BE value).
fn std_bin_get_u32_be(b:int, o:int) -> int =
  std_bin_bswap32(buf_u64(b, o));

effect(mmap)
/// [binary] std bin put u32 be. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u32_be(b:int, o:int, v:int) -> int =
  std_bin_put_u32_le(b, o, std_bin_bswap32(v));

effect(mmap)
/// [binary] std bin get u16 be. Params: (b, o). Returns: int (unsigned 16-bit BE value).
fn std_bin_get_u16_be(b:int, o:int) -> int =
  let w = buf_u64(b, o) in
  ((w & 255) << 8) | ((w >> 8) & 255);

effect(mmap)
/// [binary] std bin put u16 le. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u16_le(b:int, o:int, v:int) -> int =
  let w = buf_u64(b, o) in
  let nw = (w & -65536) | (v & 65535) in
  buf_set_u64(b, o, nw) & 0;

effect(mmap)
/// [binary] std bin put u16 be. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u16_be(b:int, o:int, v:int) -> int =
  let bsw = ((v & 255) << 8) | ((v >> 8) & 255) in
  std_bin_put_u16_le(b, o, bsw);

effect(mmap)
/// [binary] std bin get u64 le. Params: (b, o). Returns: int (64-bit LE word).
fn std_bin_get_u64_le(b:int, o:int) -> int =
  buf_u64(b, o);

effect(mmap)
/// [binary] std bin put u64 le. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u64_le(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, v) & 0;

effect(mmap)
/// [binary] std bin get u64 be. Params: (b, o). Returns: int (64-bit BE word).
fn std_bin_get_u64_be(b:int, o:int) -> int =
  let w = buf_u64(b, o) in
  (std_bin_bswap32(w) << 32) | std_bin_bswap32(w >> 32);

effect(mmap)
/// [binary] std bin put u64 be. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u64_be(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, (std_bin_bswap32(v) << 32) | std_bin_bswap32(v >> 32)) & 0;

/// [binary] std bin pack u16 le. Params: (b0, b1). Returns: int (unsigned 16-bit LE value).
fn std_bin_pack_u16_le(b0:int, b1:int) -> int =
  (b0 & 255) | ((b1 & 255) << 8);

/// [binary] std bin pack u32 le. Params: (b0, b1, b2, b3). Returns: int (unsigned 32-bit LE value).
fn std_bin_pack_u32_le(b0:int, b1:int, b2:int, b3:int) -> int =
  (b0 & 255) | ((b1 & 255) << 8) | ((b2 & 255) << 16) | ((b3 & 255) << 24);

/// [binary] std bin pack u32 be. Params: (b0, b1, b2, b3). Returns: int (unsigned 32-bit BE value).
fn std_bin_pack_u32_be(b0:int, b1:int, b2:int, b3:int) -> int =
  ((b0 & 255) << 24) | ((b1 & 255) << 16) | ((b2 & 255) << 8) | (b3 & 255);
