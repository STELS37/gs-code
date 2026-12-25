// std/zigzag.gs — Signed integer ZigZag 32/64-bit codec (protobuf/varint)
// Pure GS module contract: reuses std/varint, zero heap, branchless bijection.

import std/math
import std/varint

fn zigzag32_encode(n:int) -> int = std_varint_zigzag_encode_i32(n);

fn zigzag64_encode(n:int) -> int = (n << 1) ^ (n >> 63);

fn zigzag_bijective_tag() -> int = 1;
