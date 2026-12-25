// Hand-indexed ints_get/ints_set reference kernel for +0 B ELF64 bit-exact parity proof.

fn rv_process(buf: ints) -> ints =
  let magic = ints_get(buf, 0, 0) in
  let cap = (ints_get(buf, 1, 0) & 65535) in
  let prio = ((ints_get(buf, 1, 0) >> 16) & 255) in
  let urg = ((ints_get(buf, 1, 0) >> 24) & 1) in
  let seq = ints_get(buf, 2, 0) in
  let p0 = ints_get(buf, 3 + (0), 0) in
  let p1 = ints_get(buf, 3 + (1), 0) in
  let p2 = ints_get(buf, 3 + (2), 0) in
  let p3 = ints_get(buf, 3 + (3), 0) in
  let slot_base = 7 in
  let skey = ints_get(buf, (slot_base) + 0, 0) in
  let sval = ints_get(buf, (slot_base) + 1, 0) in
  let new_prio = prio + 1 + urg in
  let new_cap = cap ^ 255 in
  let b1 = ints_set(buf, 1, ((ints_get(buf, 1, 0) ^ (ints_get(buf, 1, 0) & 16711680)) | (((new_prio) & 255) << 16))) in
  let b2 = ints_set(b1, 1, ((ints_get(b1, 1, 0) ^ (ints_get(b1, 1, 0) & 65535)) | ((new_cap) & 65535))) in
  let b3 = ints_set(b2, 1, ((ints_get(b2, 1, 0) ^ (ints_get(b2, 1, 0) & 16777216)) | (((1) & 1) << 24))) in
  let b4 = ints_set(b3, 2, seq + 1) in
  let sum = p0 + p1 + p2 + p3 + skey + sval in
  let b5 = ints_set(b4, 3 + (0), sum) in
  let b6 = ints_set(b5, 3 + (1), (((((((0) ^ ((0) & 16711680)) | (((42) & 255) << 16))) >> 16) & 255))) in
  let b7 = ints_set(b6, (slot_base) + 0, magic) in
  ints_set(b7, (slot_base) + 1, sum + new_prio);
