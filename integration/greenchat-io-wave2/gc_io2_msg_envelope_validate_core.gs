// Pure-GS zero-libc replacement for gc_io2_msg_envelope_validate_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (room_len, body_b, max_b, att, max_att, prev_seq, cur_seq).
// Returns: 0 = OK, 1 = ERR_ROOM_ID, 2 = ERR_EMPTY, 3 = ERR_BODY_SIZE,
//          4 = ERR_ATTACH_COUNT, 5 = ERR_SEQ_REPLAY.

fn msg_envelope_validate(room_len:int, body_b:int, max_b:int, att:int, max_att:int, prev_seq:int, cur_seq:int) -> int =
  (room_len == 0 || room_len > 128) ? 1 :
  ((body_b == 0 && att == 0) ? 2 :
   (body_b > max_b ? 3 :
    (att > max_att ? 4 :
     (cur_seq <= prev_seq ? 5 : 0))));
