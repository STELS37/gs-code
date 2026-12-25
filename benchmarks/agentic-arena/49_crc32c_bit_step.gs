import std/math

// Pure-scalar Castagnoli CRC-32C 1-bit reflected step (mirrors std/crc32c:
// poly_reflected=0x82F63B78=2197175160) using recursion-free pure arithmetic.
fn xor1(a:int, b:int) -> int = ((a % 2) != (b % 2)) ? 1 : 0;
fn xor2(a:int, b:int) -> int = xor1(a, b) + xor1(a / 2, b / 2) * 2;
fn xor4(a:int, b:int) -> int = xor2(a, b) + xor2(a / 4, b / 4) * 4;
fn xor8(a:int, b:int) -> int = xor4(a, b) + xor4(a / 16, b / 16) * 16;
fn xor16(a:int, b:int) -> int = xor8(a, b) + xor8(a / 256, b / 256) * 256;
fn xor32(a:int, b:int) -> int = xor16(a, b) + xor16(a / 65536, b / 65536) * 65536;

fn solve(a:int, b:int) -> int =
  let crc = std_max(0, a) in
  let half = crc / 2 in
  let stepped = ((crc % 2) != 0) ? xor32(half, 2197175160) : half in
  stepped + std_max(0, b);
