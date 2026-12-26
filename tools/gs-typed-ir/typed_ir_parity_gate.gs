// Standalone pure-GS zero-libc parity & negative gate for gs-typed-ir/v1.
// Verifies GSF1->FNV-1a-64->GSR1 wire framing (5 payloads + 4 bad frames + tamper)
// and game_tick_crc_core.gs (4 vectors) under empty env={} with zero libc.
// Compiles deterministically via scripts/gs_typed_ir.py -> x86_64-linux-elf64.

fn read_u32_le(addr: int) -> int =
  mem_read_u8(addr) |
  (mem_read_u8(addr + 1) << 8) |
  (mem_read_u8(addr + 2) << 16) |
  (mem_read_u8(addr + 3) << 24);

fn write_u32_le(addr: int, v: int) -> int {
  mem_write_u8(addr, v & 255);
  mem_write_u8(addr + 1, (v >> 8) & 255);
  mem_write_u8(addr + 2, (v >> 16) & 255);
  mem_write_u8(addr + 3, (v >> 24) & 255);
  return 0;
}

fn fnv1a_slice(addr: int, n: int) -> int {
  let mut h: int = 0xcbf29ce484222325;
  let mut i: int = 0;
  while i < n {
    h = (h ^ mem_read_u8(addr + i)) * 0x100000001b3;
    i = i + 1;
  }
  return h;
}

fn handle_frame_mem(in_addr: int, in_len: int, out_addr: int) -> int {
  if in_len < 8 {
    return 3;
  }
  if read_u32_le(in_addr) != 0x31465347 {
    return 3;
  }
  let plen: int = read_u32_le(in_addr + 4);
  if plen < 0 || plen > 504 || in_len < 8 + plen {
    return 3;
  }
  let h: int = fnv1a_slice(in_addr + 8, plen);
  mem_write_u8(out_addr, 71);
  mem_write_u8(out_addr + 1, 83);
  mem_write_u8(out_addr + 2, 82);
  mem_write_u8(out_addr + 3, 49);
  write_u32_le(out_addr + 4, plen);
  mem_write_u64(out_addr + 8, h);
  return 0;
}

fn fill_seq(addr: int, n: int, mul: int, add: int) -> int {
  let mut i: int = 0;
  while i < n {
    mem_write_u8(addr + i, (i * mul + add) & 255);
    i = i + 1;
  }
  return 0;
}

fn check_gsf1_frame(plen: int, exp_h: int) -> int {
  write_u32_le(0, 0x31465347);
  write_u32_le(4, plen);
  if handle_frame_mem(0, 8 + plen, 1024) != 0 {
    return 1;
  }
  if read_u32_le(1024) != 0x31525347 {
    return 2;
  }
  if read_u32_le(1028) != plen {
    return 3;
  }
  if mem_read_u64(1032) != exp_h {
    return 4;
  }
  return 0;
}

fn u32(x: int) -> int = x & 4294967295;

fn fnv1a_byte(h: int, b: int) -> int =
  u32((u32(h) ^ (b & 255)) * 16777619);

fn fnv1a_u32(h: int, v: int) -> int =
  fnv1a_byte(
    fnv1a_byte(
      fnv1a_byte(
        fnv1a_byte(h, v & 255),
        (v >> 8) & 255
      ),
      (v >> 16) & 255
    ),
    (v >> 24) & 255
  );

fn step_coord(pos: int, delta: int) -> int =
  (pos + 1000 + (delta % 1000)) % 1000;

fn game_tick_step(state_hash: int, input_dir: int, dt_ms: int) -> int =
  fnv1a_u32(
    fnv1a_u32(
      fnv1a_u32(
        fnv1a_u32(
          state_hash,
          step_coord(state_hash % 1000, ((input_dir & 3) - 1) * (dt_ms & 63))
        ),
        step_coord((state_hash >> 10) % 1000, (((input_dir >> 2) & 3) - 1) * (dt_ms & 63))
      ),
      (state_hash >> 20) & 4095
    ),
    dt_ms & 255
  );

fn emit_pass_line() -> int {
  // "PASS: GS-TYPED-IR-PURE-GS-GATE\n" (31 bytes)
  mem_write_u64(2048, 0x47203a53534150);
  mem_write_u8(2048, 80);   // P
  mem_write_u8(2049, 65);   // A
  mem_write_u8(2050, 83);   // S
  mem_write_u8(2051, 83);   // S
  mem_write_u8(2052, 58);   // :
  mem_write_u8(2053, 32);   // ' '
  mem_write_u8(2054, 71);   // G
  mem_write_u8(2055, 83);   // S
  mem_write_u8(2056, 45);   // -
  mem_write_u8(2057, 84);   // T
  mem_write_u8(2058, 89);   // Y
  mem_write_u8(2059, 80);   // P
  mem_write_u8(2060, 69);   // E
  mem_write_u8(2061, 68);   // D
  mem_write_u8(2062, 45);   // -
  mem_write_u8(2063, 73);   // I
  mem_write_u8(2064, 82);   // R
  mem_write_u8(2065, 45);   // -
  mem_write_u8(2066, 80);   // P
  mem_write_u8(2067, 85);   // U
  mem_write_u8(2068, 82);   // R
  mem_write_u8(2069, 69);   // E
  mem_write_u8(2070, 45);   // -
  mem_write_u8(2071, 71);   // G
  mem_write_u8(2072, 83);   // S
  mem_write_u8(2073, 45);   // -
  mem_write_u8(2074, 71);   // G
  mem_write_u8(2075, 65);   // A
  mem_write_u8(2076, 84);   // T
  mem_write_u8(2077, 69);   // E
  mem_write_u8(2078, 10);   // \n
  if io_write_stdout(2048, 31) != 31 {
    return 4;
  }
  return 0;
}

fn gate_main() -> int {
  // 1. 5/5 GSF1 -> FNV-1a-64 -> GSR1 payload checks
  if check_gsf1_frame(0, 0xcbf29ce484222325) != 0 {
    return 11;
  }
  // "hello"
  mem_write_u8(8, 104);
  mem_write_u8(9, 101);
  mem_write_u8(10, 108);
  mem_write_u8(11, 108);
  mem_write_u8(12, 111);
  if check_gsf1_frame(5, 0xa430d84680aabd0b) != 0 {
    return 12;
  }
  // Tamper: "hello" -> "hellp" must differ and match exact tampered hash
  mem_write_u8(12, 112);
  if check_gsf1_frame(5, 0xa430d84680aabd0b) == 0 {
    return 13;
  }
  if check_gsf1_frame(5, 0xa430e54680aad322) != 0 {
    return 14;
  }
  // seq_64
  fill_seq(8, 64, 37, 13);
  if check_gsf1_frame(64, 0x00cabf4f7506d765) != 0 {
    return 15;
  }
  // seq_256
  fill_seq(8, 256, 73, 19);
  if check_gsf1_frame(256, 0x2f51fc70fce28725) != 0 {
    return 16;
  }
  // max_504
  fill_seq(8, 504, 131, 7);
  if check_gsf1_frame(504, 0xa8c2bc9066552ba5) != 0 {
    return 17;
  }

  // 2. 4/4 bad frame negative checks (must return 3)
  // short header (<8 bytes)
  if handle_frame_mem(0, 5, 1024) != 3 {
    return 21;
  }
  // bad magic "BAD!"
  write_u32_le(0, 0x21444142);
  write_u32_le(4, 0);
  if handle_frame_mem(0, 8, 1024) != 3 {
    return 22;
  }
  // truncated payload
  write_u32_le(0, 0x31465347);
  write_u32_le(4, 10);
  if handle_frame_mem(0, 13, 1024) != 3 {
    return 23;
  }
  // oversized plen=505
  write_u32_le(0, 0x31465347);
  write_u32_le(4, 505);
  if handle_frame_mem(0, 512, 1024) != 3 {
    return 24;
  }

  // 3. 4/4 game_tick_crc_core.gs vectors
  if game_tick_step(0, 0, 16) != 0xce602500 {
    return 31;
  }
  if game_tick_step(12345, 5, 16) != 0x55ec5a07 {
    return 32;
  }
  if game_tick_step(3735928559, 9, 33) != 0x9beff3f5 {
    return 33;
  }
  if game_tick_step(987654321, 15, 63) != 0xc5d6ef54 {
    return 34;
  }

  return emit_pass_line();
}
