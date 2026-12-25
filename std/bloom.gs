// Canonical GS Standard Library: std/bloom (ABI v1)
// Deterministic fixed-memory Bloom filter using double-hashing (zero heap, strict bounds).
import std/bits

fn std_bloom_max_bits() -> int = 65536;
fn std_bloom_max_hashes() -> int = 16;

fn std_bloom_params_ok(bit_count:int, hash_count:int) -> int =
  (bit_count >= 8 && bit_count <= 65536 && (bit_count % 8) == 0 && hash_count >= 1 && hash_count <= 16) ? 1 : 0;

fn std_bloom_byte_size(bit_count:int) -> int =
  bit_count > 0 ? ((bit_count + 7) / 8) : 0;

fn std_bloom_probe_index(h1:int, h2:int, i:int, bit_count:int) -> int =
  bit_count > 0 ? (((h1 + i * h2) % bit_count + bit_count) % bit_count) : -1;
