// Canonical GS Standard Library: std/mmap_frame_abi (ABI v1)
// Unifies effect(net_tcp) CLI mmap-pointer buffers with Frame-ABI word/byte semantics
// so crypto & protocol state machines (X25519, SHA-256/HKDF, AES-256-GCM, TLS 1.3)
// compile into a single zero-wrapper pure-GS zero-libc ELF64 binary.
//
// Convention: mutating helpers return `b` chained with `z * 0` to preserve strict
// evaluation order under pure-GS `--cli` lowering without heap allocation or libc.

/// [mmap frame abi] mfi u32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn mfi_u32(x:int) -> int =
  x & 4294967295;

/// [mmap frame abi] mfi rotr32. Params: (x, n). Returns: int (negative/non-zero signals contract error).
fn mfi_rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

/// [mmap frame abi] mfi rotl32. Params: (x, n). Returns: int (negative/non-zero signals contract error).
fn mfi_rotl32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u << n) | (u >> (32 - n))) & 4294967295;

effect(mmap)
/// [mmap frame abi] mfi u8. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn mfi_u8(b:int, o:int) -> int =
  buf_byte(b, o) & 255;

effect(mmap)
/// [mmap frame abi] mfi w8. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
fn mfi_w8(b:int, o:int, v:int) -> int =
  let z = buf_set_byte(b, o, v & 255) in
  b + z * 0;

effect(mmap)
/// [mmap frame abi] mfi u16be. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn mfi_u16be(b:int, o:int) -> int =
  ((buf_byte(b, o) & 255) << 8) | (buf_byte(b, o + 1) & 255);

effect(mmap)
/// [mmap frame abi] mfi w16be. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
fn mfi_w16be(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, (v >> 8) & 255) in
  let z1 = buf_set_byte(b, o + 1, v & 255) in
  b + (z0 + z1) * 0;

effect(mmap)
/// [mmap frame abi] mfi u24be. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn mfi_u24be(b:int, o:int) -> int =
  ((buf_byte(b, o) & 255) << 16) | ((buf_byte(b, o + 1) & 255) << 8) | (buf_byte(b, o + 2) & 255);

effect(mmap)
/// [mmap frame abi] mfi w24be. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
fn mfi_w24be(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, (v >> 16) & 255) in
  let z1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let z2 = buf_set_byte(b, o + 2, v & 255) in
  b + (z0 + z1 + z2) * 0;

effect(mmap)
/// [mmap frame abi] mfi u32be. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn mfi_u32be(b:int, o:int) -> int =
  (((buf_byte(b, o) & 255) << 24) |
   ((buf_byte(b, o + 1) & 255) << 16) |
   ((buf_byte(b, o + 2) & 255) << 8) |
   (buf_byte(b, o + 3) & 255)) & 4294967295;

effect(mmap)
/// [mmap frame abi] mfi w32be. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
fn mfi_w32be(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, (v >> 24) & 255) in
  let z1 = buf_set_byte(b, o + 1, (v >> 16) & 255) in
  let z2 = buf_set_byte(b, o + 2, (v >> 8) & 255) in
  let z3 = buf_set_byte(b, o + 3, v & 255) in
  b + (z0 + z1 + z2 + z3) * 0;

effect(mmap)
/// [mmap frame abi] mfi u32le. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn mfi_u32le(b:int, o:int) -> int =
  ((buf_byte(b, o) & 255) |
   ((buf_byte(b, o + 1) & 255) << 8) |
   ((buf_byte(b, o + 2) & 255) << 16) |
   ((buf_byte(b, o + 3) & 255) << 24)) & 4294967295;

effect(mmap)
/// [mmap frame abi] mfi w32le. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
fn mfi_w32le(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, v & 255) in
  let z1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let z2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let z3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  b + (z0 + z1 + z2 + z3) * 0;

effect(mmap)
/// [mmap frame abi] mfi u64le. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn mfi_u64le(b:int, o:int) -> int =
  (buf_byte(b, o) & 255) |
  ((buf_byte(b, o + 1) & 255) << 8) |
  ((buf_byte(b, o + 2) & 255) << 16) |
  ((buf_byte(b, o + 3) & 255) << 24) |
  ((buf_byte(b, o + 4) & 255) << 32) |
  ((buf_byte(b, o + 5) & 255) << 40) |
  ((buf_byte(b, o + 6) & 255) << 48) |
  ((buf_byte(b, o + 7) & 255) << 56);

effect(mmap)
/// [mmap frame abi] mfi w64le. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
fn mfi_w64le(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, v & 255) in
  let z1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let z2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let z3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let z4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let z5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let z6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let z7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  b + (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) * 0;

// Frame-ABI word-addressed drop-in over mmap (i32 slots at byte offset 4 * idx).
effect(mmap)
/// [mmap frame abi] mfi get. Params: (b, idx). Returns: int (negative/non-zero signals contract error).
fn mfi_get(b:int, idx:int) -> int =
  mfi_u32le(b, idx * 4);

effect(mmap)
/// [mmap frame abi] mfi set. Params: (b, idx, v). Returns: int (negative/non-zero signals contract error).
fn mfi_set(b:int, idx:int, v:int) -> int =
  mfi_w32le(b, idx * 4, v);
