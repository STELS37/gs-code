/// Exact numerators for source-over compositing and scanline intersections.
/// The host divides with a documented integer rounding convention.
fn raster_over(src:int,dst:int,alpha:int)->int
  requires src >= 0 && src <= 255 && dst >= 0 && dst <= 255 && alpha >= 0 && alpha <= 255
  ensures result == src*alpha+dst*(255-alpha)
  = dst*255+(src-dst)*alpha;

/// Compute horizontal scanline crossing coordinate for edge segment.
fn raster_crossing(x0:int,y0:int,x1:int,y1:int,y:int)->int
  ensures result == x0*(y1-y0)+(y-y0)*(x1-x0)
  = x0*(y1-y)+x1*(y-y0);

/// Compute horizontal half-width limit of ellipse at offset dy.
fn raster_ellipse_limit(w:int,h:int,dy:int)->int
  ensures result == w*w*(h*h-dy*dy)
  = w*w*(h-dy)*(h+dy);

/// Persistent RGBA frame and one 32x32 four-sample scratch tile.
fn raster_frame_bytes(w:int,h:int)->int
  ensures result == w*h*4+16384
  = w*h*4+16384;
