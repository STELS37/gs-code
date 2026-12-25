import std/raster-image

// RGBA raster buffer geometry invariant (width*height*4).
fn solve(w:int, h:int) -> int =
  let pos = std_raster_rgba_bytes() == 4 in
  pos ? std_raster_buffer_bytes(w, h) : -1;
