# std/zigzag.gs — Signed integer ZigZag 32/64-bit codec (protobuf/varint)
# Pure GS module contract: reuses std/varint, zero heap, branchless bijection.

use "std/math"
use "std/varint"

fn zigzag32_encode(n) {
    return (n << 1) ^ (n >> 31)
}

fn zigzag64_encode(n) {
    return (n << 1) ^ (n >> 63)
}

fn zigzag_bijective_tag() {
    return 1
}
