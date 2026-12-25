fn workspace_const(sel:int) -> int =
  (sel == 0) ? 65536 :
  (sel == 1) ? 4096 :
  (sel == 2) ? 16384 :
  (sel == 3) ? 256 :
  (sel == 4) ? 7 :
  (sel == 5) ? 1792 :
  (sel == 6) ? 6912 :
  (sel == 7) ? 12224 :
  (sel == 8) ? 1024 :
  (sel == 9) ? 768 : (0 - 1);

fn select_paint_mode(has_pt:int, has_wr:int, has_axis:int, alpha:int) -> int =
  (has_pt == 1) ? 3 :
  (has_wr == 1) ? 2 :
  (has_axis == 1) ? 2 :
  (alpha == 255) ? 0 : 1;

fn select_paint_opacity(has_pt:int, has_wr:int, has_axis:int, alpha:int) -> int =
  (has_pt == 1) ? 0 :
  (has_wr == 1) ? 255 :
  (has_axis == 1) ? alpha : 0;

fn select_paint_source(has_pt:int, has_wr:int, has_axis:int, alpha:int, word:int) -> int =
  (has_pt == 0 && has_wr == 0 && has_axis == 0 && alpha == 255) ? word : 1792;

fn is_varying_mode(mode:int) -> int =
  (mode >= 2) ? 1 : 0;

fn needs_flush(n:int, mode:int, phase_end:int, count:int) -> int =
  (n == 256 || (mode >= 2 && (phase_end + count) > 12224)) ? 1 : 0;

fn compute_next_phase_end(mode:int, phase_end:int, count:int) -> int =
  (mode >= 2) ? (phase_end + count) : phase_end;

fn compute_command_word_offset(cmd_idx:int) -> int =
  (cmd_idx >= 0 && cmd_idx < 256) ? (cmd_idx * 7) : (0 - 1);

fn compute_command_field_word(cmd_idx:int, field_idx:int) -> int =
  (cmd_idx >= 0 && cmd_idx < 256 && field_idx >= 0 && field_idx < 7) ?
  (cmd_idx * 7 + field_idx) : (0 - 1);

fn compute_phase_slot(varying:int, phase_end:int) -> int =
  (varying == 1) ? phase_end : 0;

fn compute_palette_byte_offset(t:int) -> int =
  (t >= 0 && t < 256) ? (23552 + t * 4) : (0 - 1);

fn compute_ramp_src_offset(t:int) -> int =
  (t >= 0 && t < 256) ? (t * 4) : (0 - 1);

fn compute_ramp_dst_offset(t:int) -> int =
  (t >= 0 && t < 256) ? (t * 3) : (0 - 1);

fn compute_channel_table_offset(c:int) -> int =
  (c >= 0 && c < 4) ? (c * 256) : (0 - 1);

fn should_flush_prepare(same_paint:int, n:int) -> int =
  (same_paint == 0 && n > 0) ? 1 : 0;

fn check_kernel_region(val:int) -> int =
  (val != 0) ? 1 : 0;

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? workspace_const(s1) :
  (s0 == 1) ? select_paint_mode(s1, s2, s3, s4) :
  (s0 == 2) ? select_paint_opacity(s1, s2, s3, s4) :
  (s0 == 3) ? select_paint_source(s1, s2, s3, s4, s5) :
  (s0 == 4) ? is_varying_mode(s1) :
  (s0 == 5) ? needs_flush(s1, s2, s3, s4) :
  (s0 == 6) ? compute_next_phase_end(s1, s2, s3) :
  (s0 == 7) ? compute_command_word_offset(s1) :
  (s0 == 8) ? compute_command_field_word(s1, s2) :
  (s0 == 9) ? compute_phase_slot(s1, s2) :
  (s0 == 10) ? compute_palette_byte_offset(s1) :
  (s0 == 11) ? compute_ramp_src_offset(s1) :
  (s0 == 12) ? compute_ramp_dst_offset(s1) :
  (s0 == 13) ? compute_channel_table_offset(s1) :
  (s0 == 14) ? should_flush_prepare(s1, s2) :
  (s0 == 15) ? check_kernel_region(s1) : (0 - 1);
