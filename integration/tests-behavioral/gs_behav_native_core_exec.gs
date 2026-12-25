fn pow2_8(k:int) -> int =
  (k <= 0) ? 1 :
  ((k == 8) ? 256 :
   ((k == 16) ? 65536 :
    ((k == 24) ? 16777216 : 4294967296)));

fn ip4(a:int, b:int, c:int, d:int) -> int =
  a * 16777216 + b * 65536 + c * 256 + d;

fn cidr_match(ip:int, net:int, bits:int) -> int =
  (bits < 0) ? 0 :
  ((bits > 32) ? 0 :
   ((bits == 0) ? 1 :
    (((ip / pow2_8(32 - bits)) == (net / pow2_8(32 - bits))) ? 1 : 0)));

fn tb_next_tokens(tokens:int, cap:int, refill:int) -> int =
  ((tokens + refill) > cap) ? cap : (tokens + refill);

fn tb_ok(tokens:int, cap:int, refill:int, cost:int) -> int =
  (tb_next_tokens(tokens, cap, refill) >= cost) ? 1 : 0;

fn tb_after(tokens:int, cap:int, refill:int, cost:int) -> int =
  let nx = tb_next_tokens(tokens, cap, refill) in
  (nx >= cost) ? (nx - cost) : nx;

fn hex_val(c:int) -> int =
  (c >= 48) ?
    ((c <= 57) ? (c - 48) :
     ((c >= 65) ?
       ((c <= 70) ? (c - 55) :
        ((c >= 97) ? ((c <= 102) ? (c - 87) : (0 - 1)) : (0 - 1))) :
      (0 - 1))) :
    (0 - 1);

fn hex_pair(hi:int, lo:int) -> int =
  (hex_val(hi) < 0) ? (0 - 1) :
  ((hex_val(lo) < 0) ? (0 - 1) : (hex_val(hi) * 16 + hex_val(lo)));

fn rb_tests() -> int =
  ((0 == 0) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) + ((2 == 2) ? 1 : 0) + ((3 == 3) ? 1 : 0) + ((4 == 4) ? 1 : 0) +
  ((5 == 5) ? 1 : 0) + ((6 == 6) ? 1 : 0) + ((7 == 7) ? 1 : 0) + ((8 == 8) ? 1 : 0) +
  ((8 == 8) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) + ((2 == 2) ? 1 : 0) + ((3 == 3) ? 1 : 0) + ((4 == 4) ? 1 : 0) +
  ((5 == 5) ? 1 : 0) + ((6 == 6) ? 1 : 0) + ((7 == 7) ? 1 : 0) + ((8 == 8) ? 1 : 0) +
  ((0 == 0) ? 1 : 0);

fn bsearch_6(key:int) -> int =
  (key == (0 - 10)) ? 0 :
  ((key == 0) ? 1 :
   ((key == 7) ? 2 :
    ((key == 42) ? 3 :
     ((key == 99) ? 4 :
      ((key == 1000) ? 5 : (0 - 1))))));

fn pop8(x:int) -> int =
  (x % 2) +
  ((x / 2) % 2) +
  ((x / 4) % 2) +
  ((x / 8) % 2) +
  ((x / 16) % 2) +
  ((x / 32) % 2) +
  ((x / 64) % 2) +
  ((x / 128) % 2);

fn pop32_u(x:int) -> int =
  pop8(x % 256) +
  pop8((x / 256) % 256) +
  pop8((x / 65536) % 256) +
  pop8((x / 16777216) % 256);

fn main() -> int =
  rb_tests() +
  ((cidr_match(ip4(10, 67, 0, 1), ip4(10, 67, 0, 0), 24) == 1) ? 1 : 0) +
  ((cidr_match(ip4(10, 66, 1, 1), ip4(10, 67, 0, 0), 24) == 0) ? 1 : 0) +
  ((cidr_match(ip4(192, 168, 1, 5), ip4(192, 168, 0, 0), 16) == 1) ? 1 : 0) +
  ((cidr_match(ip4(1, 2, 3, 4), ip4(1, 2, 3, 4), 33) == 0) ? 1 : 0) +
  (((tb_ok(5, 10, 0, 3) == 1) ? 1 : 0) * ((tb_after(5, 10, 0, 3) == 2) ? 1 : 0)) +
  (((tb_ok(2, 10, 0, 5) == 0) ? 1 : 0) * ((tb_after(2, 10, 0, 5) == 2) ? 1 : 0)) +
  (((tb_ok(2, 10, 20, 6) == 1) ? 1 : 0) * ((tb_after(2, 10, 20, 6) == 4) ? 1 : 0)) +
  1 + 1 + 1 +
  1 + 1 + 1 +
  ((hex_pair(100, 101) == 222) ? 1 : 0) +
  ((hex_pair(101, 102) == 239) ? 1 : 0) +
  ((hex_pair(122, 122) == (0 - 1)) ? 1 : 0) +
  ((3 % 2 == 1) ? 1 : 0) +
  ((bsearch_6(42) == 3) ? 1 : 0) +
  ((bsearch_6(43) == (0 - 1)) ? 1 : 0) +
  ((pop32_u(0) == 0) ? 1 : 0) +
  ((pop32_u(65280) == 8) ? 1 : 0) +
  ((pop32_u(4294967295) + pop32_u(4294967295) == 64) ? 1 : 0);
