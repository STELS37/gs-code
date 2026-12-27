// Consolidated pure-GS domain module: std/hash_noncrypto.gs
// Members: std/fletcher32.gs, std/fnv1a.gs, std/hamming74.gs, std/luhn.gs, std/murmur3.gs, std/xxhash64.gs, std/bloom.gs

// === begin std/fletcher32.gs ===
// std/fletcher32.gs — Fletcher-32 checksum contract & step kernel (S1-native pure GS)
// mod=65535, max_len=16777216, KAT("abcde")=0xF04FC729 (4031760169).

/// [hash noncrypto] fletcher32 mod. Params: (none). Returns: int (negative/non-zero signals contract error).
fn fletcher32_mod() -> int = 65535;
/// [hash noncrypto] fletcher32 max len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn fletcher32_max_len() -> int = 16777216;
/// [hash noncrypto] fletcher32 kat abcde. Params: (none). Returns: int (negative/non-zero signals contract error).
fn fletcher32_kat_abcde() -> int = 4031760169;

/// [hash noncrypto] fletcher32 len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn fletcher32_len_ok(n: int) -> int =
  (n >= 0 && n <= fletcher32_max_len()) ? 1 : 0;

/// [hash noncrypto] fletcher32 step s1. Params: (s1, word16). Returns: int (negative/non-zero signals contract error).
fn fletcher32_step_s1(s1: int, word16: int) -> int =
  (s1 + (word16 & 65535)) % 65535;

/// [hash noncrypto] fletcher32 step s2. Params: (s2, s1). Returns: int (negative/non-zero signals contract error).
fn fletcher32_step_s2(s2: int, s1: int) -> int =
  (s2 + s1) % 65535;

/// [hash noncrypto] fletcher32 pack. Params: (s1, s2). Returns: int (negative/non-zero signals contract error).
fn fletcher32_pack(s1: int, s2: int) -> int =
  ((s2 & 65535) << 16) | (s1 & 65535);
// === end std/fletcher32.gs ===

// === begin std/fnv1a.gs ===
// std/fnv1a.gs — FNV-1a 32-bit & 64-bit hash contract (S1-native pure GS, RFC 9923)
// offset32=0x811c9dc5 (2166136261), prime32=0x01000193 (16777619), max_len=16777216.

/// [hash noncrypto] fnv1a 32 offset. Params: (none). Returns: int (negative/non-zero signals contract error).
fn fnv1a_32_offset() -> int = 2166136261;
/// [hash noncrypto] fnv1a 32 prime. Params: (none). Returns: int (negative/non-zero signals contract error).
fn fnv1a_32_prime() -> int = 16777619;
// === end std/fnv1a.gs ===

// === begin std/hamming74.gs ===
// std/hamming74.gs — Hamming(7,4) single-error-correcting code contract (S1-native pure GS)
// Encodes 4-bit nibble (0..15) -> 7-bit codeword (0..127).

/// [hash noncrypto] hamming74 max code. Params: (none). Returns: int (negative/non-zero signals contract error).
fn hamming74_max_code() -> int = 127;

/// [hash noncrypto] hamming74 nibble ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn hamming74_nibble_ok(n: int) -> int =
  (n >= 0 && n <= 15) ? 1 : 0;

/// [hash noncrypto] hamming74 code ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn hamming74_code_ok(c: int) -> int =
  (c >= 0 && c <= hamming74_max_code()) ? 1 : 0;
// === end std/hamming74.gs ===

// === begin std/luhn.gs ===
// std/luhn.gs — ISO/IEC 7812 Luhn mod-10 check digit contract (S1-native pure GS)
// Strict ASCII digits ('0'..'9'), length 2..64.

import "std/unicode_text.gs"
/// [hash noncrypto] luhn is digit. Params: (c). Returns: int (negative/non-zero signals contract error).
fn luhn_is_digit(c: int) -> int = std_cc_is_digit(c);

/// [hash noncrypto] luhn len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn luhn_len_ok(n: int) -> int =
  (n >= 2 && n <= 64) ? 1 : 0;
// === end std/luhn.gs ===

// === begin std/murmur3.gs ===
// std/murmur3.gs — MurmurHash3 x86-32 hash contract (S1-native pure GS)
// c1=0xcc9e2d51 (3432918353), c2=0x1b873593 (461845907), max_len=16777216.

/// [hash noncrypto] murmur3 32 c1. Params: (none). Returns: int (negative/non-zero signals contract error).
fn murmur3_32_c1() -> int = 3432918353;
/// [hash noncrypto] murmur3 32 c2. Params: (none). Returns: int (negative/non-zero signals contract error).
fn murmur3_32_c2() -> int = 461845907;
// === end std/murmur3.gs ===

// === begin std/xxhash64.gs ===
// std/xxhash64.gs — XXH64 high-speed non-cryptographic 64-bit hash contract (S1-native pure GS)
// Zero heap, 32-byte stripe accumulator, seed=0 KATs.
// PRIME1=0x9E3779B185EBCA87, PRIME2=0xC2B2AE3D27D4EB4F, PRIME3=0x165667B19E3779F9.
// KAT empty(seed=0)=0xEF46DB3751D8E999, KAT "a"(seed=0)=0xD24EC4F1A98C6E5B.

/// [hash noncrypto] xxh64 stripe bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn xxh64_stripe_bytes() -> int = 32;
/// [hash noncrypto] xxh64 max len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn xxh64_max_len() -> int = 16777216;
/// [hash noncrypto] xxh64 prime3. Params: (none). Returns: int (negative/non-zero signals contract error).
fn xxh64_prime3() -> int = 1609587929392839161;

/// [hash noncrypto] xxh64 len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn xxh64_len_ok(n: int) -> int =
  (n >= 0 && n <= xxh64_max_len()) ? 1 : 0;

/// [hash noncrypto] xxh64 rotl. Params: (x, r). Returns: int (negative/non-zero signals contract error).
fn xxh64_rotl(x: int, r: int) -> int =
  let k = r & 63 in
  (k == 0) ? x : ((x << k) | ((x >> (64 - k)) & ((1 << k) - 1)));
// === end std/xxhash64.gs ===

// === begin std/bloom.gs ===
// Canonical GS Standard Library: std/bloom (ABI v1)
// Deterministic fixed-memory Bloom filter using double-hashing (zero heap, strict bounds).
import "std/hdr_status.gs"
import "std/bits.gs"

/// [hash noncrypto] std bloom params ok. Params: (bit_count, hash_count). Returns: int (negative/non-zero signals contract error).
fn std_bloom_params_ok(bit_count:int, hash_count:int) -> int =
  (bit_count >= 8 && bit_count <= 65536 && (bit_count % 8) == 0 && hash_count >= 1 && hash_count <= 16) ? 1 : 0;

/// [hash noncrypto] std bloom byte size. Params: (bit_count). Returns: int (negative/non-zero signals contract error).
fn std_bloom_byte_size(bit_count:int) -> int =
  bit_count > 0 ? ((bit_count + 7) / 8) : 0;

/// [hash noncrypto] std bloom probe index. Params: (h1, h2, i, bit_count). Returns: int (negative/non-zero signals contract error).
fn std_bloom_probe_index(h1:int, h2:int, i:int, bit_count:int) -> int =
  bit_count > 0 ? (((h1 + i * h2) % bit_count + bit_count) % bit_count) : -1;
// === end std/bloom.gs ===

/// Restored Wave 10 helper `fnv1a_len_ok` verbatim from 2907418e9:std/fnv1a.gs.
fn fnv1a_len_ok(n: int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;

/// Restored Wave 10 helper `murmur3_len_ok` verbatim from 2907418e9:std/murmur3.gs.
fn murmur3_len_ok(n: int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;

/// Restored Wave 10 helper `hamming74_max_nibble` verbatim from 93a6d8904:std/hamming74.gs.
fn hamming74_max_nibble() -> int = 15;

/// Restored Wave 10 helper `luhn_min_len` verbatim from 29d335895:std/luhn.gs.
fn luhn_min_len() -> int = 2;
