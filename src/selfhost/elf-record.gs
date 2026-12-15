// GS-owned Linux record entry protocol. Negative template words are
// typed holes: -1 unsigned imm32, -2 PC-relative branch/call, -3 imm8.
// The host supplies the already derived layout coordinates and relocations.
fn record_frame() -> ints ensures result==ints(72,129,236,-1);
fn record_header() -> ints ensures result==ints(72,137,230,186,-1);
fn record_init() -> ints ensures result==ints(69,49,228,69,49,246,185,255,255,255,255);
fn record_load() -> ints ensures result==ints(72,139,132,36,-1);
fn record_store() -> ints ensures result==ints(72,137,132,36,-1);
fn record_region() -> ints ensures result==ints(
  72,57,200,15,135,-2,
  72,137,132,36,-1,
  76,137,164,36,-1,
  72,193,224,-3,73,1,196,73,57,204,15,135,-2);
fn record_first() -> ints ensures result==ints(77,137,230);
fn record_bool() -> ints ensures result==ints(72,131,248,1,15,135,-2);
// Anonymous, private read/write memory. Zero logical extent maps one byte;
// Linux rounds to pages. The kernel still receives the true logical extent.
fn record_map() -> ints ensures result==ints(49,255,76,137,230,72,133,246,117,5,190,1,0,0,0,
  186,3,0,0,0,65,186,34,0,0,0,73,199,192,255,255,255,255,69,49,201,
  184,9,0,0,0,15,5,72,133,192,15,136,-2,73,137,197);
fn record_payload(output:bool) -> ints
  ensures result== (output ? ints(76,137,238,76,137,242) : ints(76,137,238,76,137,226));
fn record_empty() -> ints ensures result==ints(72,133,210,15,132,-2);
fn record_fd() -> ints ensures result==ints(191,-1);
fn record_io() -> ints ensures result==ints(184,-1,15,5,72,131,248,252,15,132,-2,
  72,133,192,15,142,-2,72,1,198,72,41,194,15,133,-2);
fn record_call() -> ints ensures result==ints(76,137,239,76,137,230,72,141,148,36,-1,
  232,-2,72,133,210,15,133,-2);
fn record_admit() -> ints ensures result==ints(72,133,192,15,132,-2);
fn record_result() -> ints ensures result==ints(72,137,4,36);
// Frame/read, region and scalar arguments, mapping/read, kernel, write, exit.
fn record_plan() -> ints ensures result==ints(0,1,2,3,4,5,6,7,8,9);


// Shared affine region orchestration fragments. All stack coordinates and
// immediates come from the checked image layout. The entry keeps the arena
// base in r13 and its byte extent in r12, matching the region-call ABI.
fn record_affine() -> ints ensures result==ints(
  72,139,132,36,-1,72,105,192,-1,72,5,-1);
fn record_immediate() -> ints ensures result==ints(72,199,192,-1);
fn record_limit() -> ints ensures result==ints(72,61,-1,15,135,-2);
fn record_slot_limit() -> ints ensures result==ints(72,59,132,36,-1,15,135,-2);
fn record_total() -> ints ensures result==ints(73,137,196);
fn record_add_slot() -> ints ensures result==ints(72,3,132,36,-1);
fn record_sub_slot() -> ints ensures result==ints(72,43,132,36,-1);
fn record_select_region() -> ints ensures result==ints(76,3,172,36,-1,76,139,180,36,-1);
fn record_view() -> ints ensures result==ints(
  76,137,238,72,3,180,36,-1,72,139,148,36,-1);
fn record_view_fixed() -> ints ensures result==ints(
  76,137,238,72,3,180,36,-1,186,-1);
fn record_embed() -> ints ensures result==ints(
  72,141,53,-2,76,137,239,72,3,188,36,-1,185,-1,252,243,165);
fn record_word() -> ints ensures result==ints(72,139,132,36,-1,73,99,132,5,-1);
fn record_not_one() -> ints ensures result==ints(72,131,248,1,15,133,-2);
fn record_positive() -> ints ensures result==ints(72,133,192,15,142,-2);
fn record_jump() -> ints ensures result==ints(233,-2);
fn record_frontend_plan() -> ints ensures result==ints(0,1,2,3,4,5,6,7,8,9,10);


// Compact byte output from a first-region s32 state. Status and the
// [start,length] view are checked before reading any payload. Forward
// compaction to the region base cannot overwrite a future source word.
// The actual native entry decoder independently checks all branches.
fn record_slice_bounds() -> ints ensures result==ints(
  73,129,254,-1,15,130,-2,
  65,129,189,-1,-1,15,133,-2,
  73,99,181,-1,73,99,149,-1,
  76,137,240,72,193,232,2,
  72,57,198,15,135,-2,
  72,41,240,72,57,194,15,135,-2,
  73,141,116,181,0,76,137,239,72,137,209,
  72,133,201,15,132,-2);
fn record_slice_byte() -> ints ensures result==ints(
  139,6,61,255,0,0,0,15,135,-2,
  136,7,72,131,198,4,72,255,199,72,255,201,15,133,-2);
fn record_slice_end() -> ints ensures result==ints(76,137,238);

// A zero-owned region is anonymous memory, not an input payload.
// Read only subsequent regions; the same region vector is passed.
fn record_read_tail() -> ints ensures result==ints(76,137,238,76,1,246,76,137,226,76,41,242);

// Load a physical register lane from the checked record vector. Pointer
// lanes hold offsets until the whole input extent has been admitted and
// mapped. Adding the retained arena base here does not copy the payload.
fn record_register_lane(register:int,pointer:bool) -> ints
  ensures result==(let low=register>=8 ? register-8 : register,
    load=ints(register>=8 ? 76 : 72,139,132+8*low,36,-1) in
    pointer ? ints_concat(load,ints(register>=8 ? 77 : 76,1,232+low)) : load);
fn record_register_call() -> ints ensures result==ints(232,-2);

// Streaming result fragments share the record entry frame. The count
// is emitted before the payload; a single stack page holds only the
// currently demanded output cells.
fn record_stream_header() -> ints ensures result==ints(
  72,133,192,15,136,-2,72,137,132,36,-1,
  72,141,180,36,-1,186,8,0,0,0);
fn record_stream_zero() -> ints ensures result==ints(72,199,132,36,-1,0,0,0,0);
fn record_stream_cursor() -> ints ensures result==ints(
  72,139,132,36,-1,72,59,132,36,-1,15,131,-2);
fn record_stream_cell(width:int) -> ints
  ensures result==(width==2 ?
    ints(72,61,255,255,0,0,15,135,-2,76,139,148,36,-1,102,66,137,132,20,-1) :
    ints(76,139,148,36,-1,74,137,132,20,-1));
fn record_stream_advance(width:int) -> ints ensures result==ints(
  72,255,132,36,-1,73,131,194,width,76,137,148,36,-1,
  73,129,250,-1,15,133,-2);
fn record_stream_flush() -> ints ensures result==ints(
  72,141,180,36,-1,72,139,148,36,-1);
fn record_stream_direct(width:int) -> ints ensures result==ints(
  72,193,226,width==8?3:1);

// RAX=start, RDX=actual region count. Unsigned checks reject both
// negative coordinates and an extent beyond the original region.
// Accumulate the checked lengths before emitting any output.
fn record_stream_span_check() -> ints ensures result==ints(
  72,57,208,15,135,-2,72,41,194,
  72,139,140,36,-1,72,57,209,15,135,-2,
  72,1,140,36,-1);
fn record_stream_span_total() -> ints ensures result==ints(
  72,139,132,36,-1,72,59,132,36,-1,15,133,-2);
// RSI=original region pointer, RAX=checked start.
fn record_stream_span_address(width:int) -> ints ensures result==ints(
  72,141,52,width==8?198:70);
