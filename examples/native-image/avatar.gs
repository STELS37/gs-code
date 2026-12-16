// A complete image policy in GS: center-crop to a square, orient, then
// reconstruct an RGBA avatar. The caller supplies pixels and one arena.
// Source closure: stdlib/raster-image.gs. No host-side crop arithmetic.
fn avatar(out:ints,pixels:ints,width:int,height:int,size:int,orientation:int)->ints
  ensures ints_len(result)==ints_len(out)
  = let side=width<height?width:height in
    let x=u32_shr(width-side,1) in let y=u32_shr(height-side,1) in
    image_transform_values(out,pixels,width,height,0,x,y,side,side,orientation,size,size,1);
