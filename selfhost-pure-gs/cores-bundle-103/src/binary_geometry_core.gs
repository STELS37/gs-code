fn binary_block_bytes() -> int ensures result == 65536 = 65536;
fn binary_tag_bytes() -> int ensures result == 16 = 16;
fn binary_header_bytes() -> int ensures result == 120 = 120;

fn binary_digit_group_0(n:int) -> int
  =
    let q36 = n >= 4503599627370496 ? 68719476736 : 0 in
    let r36 = n - q36 * 65536 in
    let q35 = r36 >= 2251799813685248 ? 34359738368 : 0 in
    let r35 = r36 - q35 * 65536 in
    let q34 = r35 >= 1125899906842624 ? 17179869184 : 0 in
    let r34 = r35 - q34 * 65536 in
    let q33 = r34 >= 562949953421312 ? 8589934592 : 0 in
    let r33 = r34 - q33 * 65536 in
    let q32 = r33 >= 281474976710656 ? 4294967296 : 0 in
    let r32 = r33 - q32 * 65536 in
    let q31 = r32 >= 140737488355328 ? 2147483648 : 0 in
    let r31 = r32 - q31 * 65536 in
    let q30 = r31 >= 70368744177664 ? 1073741824 : 0 in
    let r30 = r31 - q30 * 65536 in
    let q29 = r30 >= 35184372088832 ? 536870912 : 0 in
    let r29 = r30 - q29 * 65536 in
    let q28 = r29 >= 17592186044416 ? 268435456 : 0 in
    q28 + q29 + q30 + q31 + q32 + q33 + q34 + q35 + q36;

fn binary_digit_group_1(n:int) -> int
  =
    let q27 = n >= 8796093022208 ? 134217728 : 0 in
    let r27 = n - q27 * 65536 in
    let q26 = r27 >= 4398046511104 ? 67108864 : 0 in
    let r26 = r27 - q26 * 65536 in
    let q25 = r26 >= 2199023255552 ? 33554432 : 0 in
    let r25 = r26 - q25 * 65536 in
    let q24 = r25 >= 1099511627776 ? 16777216 : 0 in
    let r24 = r25 - q24 * 65536 in
    let q23 = r24 >= 549755813888 ? 8388608 : 0 in
    let r23 = r24 - q23 * 65536 in
    let q22 = r23 >= 274877906944 ? 4194304 : 0 in
    let r22 = r23 - q22 * 65536 in
    let q21 = r22 >= 137438953472 ? 2097152 : 0 in
    let r21 = r22 - q21 * 65536 in
    let q20 = r21 >= 68719476736 ? 1048576 : 0 in
    let r20 = r21 - q20 * 65536 in
    let q19 = r20 >= 34359738368 ? 524288 : 0 in
    q19 + q20 + q21 + q22 + q23 + q24 + q25 + q26 + q27;

fn binary_digit_group_2(n:int) -> int
  =
    let q18 = n >= 17179869184 ? 262144 : 0 in
    let r18 = n - q18 * 65536 in
    let q17 = r18 >= 8589934592 ? 131072 : 0 in
    let r17 = r18 - q17 * 65536 in
    let q16 = r17 >= 4294967296 ? 65536 : 0 in
    let r16 = r17 - q16 * 65536 in
    let q15 = r16 >= 2147483648 ? 32768 : 0 in
    let r15 = r16 - q15 * 65536 in
    let q14 = r15 >= 1073741824 ? 16384 : 0 in
    let r14 = r15 - q14 * 65536 in
    let q13 = r14 >= 536870912 ? 8192 : 0 in
    let r13 = r14 - q13 * 65536 in
    let q12 = r13 >= 268435456 ? 4096 : 0 in
    let r12 = r13 - q12 * 65536 in
    let q11 = r12 >= 134217728 ? 2048 : 0 in
    let r11 = r12 - q11 * 65536 in
    let q10 = r11 >= 67108864 ? 1024 : 0 in
    q10 + q11 + q12 + q13 + q14 + q15 + q16 + q17 + q18;

fn binary_digit_group_3(n:int) -> int
  =
    let q9 = n >= 33554432 ? 512 : 0 in
    let r9 = n - q9 * 65536 in
    let q8 = r9 >= 16777216 ? 256 : 0 in
    let r8 = r9 - q8 * 65536 in
    let q7 = r8 >= 8388608 ? 128 : 0 in
    let r7 = r8 - q7 * 65536 in
    let q6 = r7 >= 4194304 ? 64 : 0 in
    let r6 = r7 - q6 * 65536 in
    let q5 = r6 >= 2097152 ? 32 : 0 in
    let r5 = r6 - q5 * 65536 in
    let q4 = r5 >= 1048576 ? 16 : 0 in
    let r4 = r5 - q4 * 65536 in
    let q3 = r4 >= 524288 ? 8 : 0 in
    let r3 = r4 - q3 * 65536 in
    let q2 = r3 >= 262144 ? 4 : 0 in
    let r2 = r3 - q2 * 65536 in
    let q1 = r2 >= 131072 ? 2 : 0 in
    let r1 = r2 - q1 * 65536 in
    let q0 = r1 >= 65536 ? 1 : 0 in
    q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8 + q9;

fn binary_floor_blocks(n:int) -> int
  = let a = binary_digit_group_0(n) in
    let r = n - a * 65536 in
    let b = binary_digit_group_1(r) in
    let s = r - b * 65536 in
    let c = binary_digit_group_2(s) in
    a + b + c + binary_digit_group_3(s - c * 65536);

fn binary_blocks(n:int) -> int
  = let q = binary_floor_blocks(n) in q + (q * 65536 < n ? 1 : 0);

fn binary_physical_bytes(n:int) -> int
  = n + binary_blocks(n) * binary_tag_bytes() + binary_header_bytes();

fn binary_record_offset(index:int) -> int
  = binary_header_bytes() + index * (binary_block_bytes() + binary_tag_bytes());

fn binary_record_length(n:int, index:int) -> int
  = let remaining = n - index * binary_block_bytes() in
    remaining < 0 ? 0 : remaining > binary_block_bytes() ? binary_block_bytes() : remaining;

fn main(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int
  ensures (result >= 0 || result < 0)
  = op == 0 ? binary_block_bytes()
  : op == 1 ? binary_tag_bytes()
  : op == 2 ? binary_header_bytes()
  : op == 3 ? binary_floor_blocks(a)
  : op == 4 ? binary_blocks(a)
  : op == 5 ? binary_physical_bytes(a)
  : op == 6 ? binary_record_offset(a)
  : op == 7 ? binary_record_length(a, b)
  : 0;
