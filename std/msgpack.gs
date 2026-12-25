// Canonical GS Standard Library: std/msgpack (ABI v1)
// MessagePack binary serialization core contracts (fixint/fixmap/fixarray/fixstr/nil/bool/uint/bin/str/array/map).
import std/bits

fn std_msgpack_max_depth() -> int = 16;
fn std_msgpack_is_pos_fixint(b:int) -> int = (b >= 0 && b <= 127) ? 1 : 0;
fn std_msgpack_is_neg_fixint(b:int) -> int = (b >= 224 && b <= 255) ? 1 : 0;
fn std_msgpack_is_fixmap(b:int) -> int = (b >= 128 && b <= 143) ? 1 : 0;
fn std_msgpack_is_fixarray(b:int) -> int = (b >= 144 && b <= 159) ? 1 : 0;
fn std_msgpack_is_fixstr(b:int) -> int = (b >= 160 && b <= 191) ? 1 : 0;
fn std_msgpack_is_never_used(b:int) -> int = (b == 193) ? 1 : 0;
