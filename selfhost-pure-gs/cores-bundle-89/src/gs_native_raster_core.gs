fn raster_over(src: int, dst: int, alpha: int) -> int =
    (src < 0) ? -1
    : (src > 255) ? -1
    : (dst < 0) ? -1
    : (dst > 255) ? -1
    : (alpha < 0) ? -1
    : (alpha > 255) ? -1
    : ((dst * 255) + ((src - dst) * alpha));

fn raster_crossing(p0: int, p1: int, p2: int, p3: int, p4: int) -> int =
    (p0 * (p3 - p4)) + (p2 * (p4 - p1));

fn raster_ellipse_limit(p0: int, p1: int, p2: int) -> int =
    ((p0 * p0) * (p1 - p2)) * (p1 + p2);

fn raster_frame_bytes(p0: int, p1: int) -> int =
    ((p0 * p1) * 4) + 16384;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? raster_over(a1, a2, a3)
    : (mode == 1) ? raster_crossing(a1, a2, a3, a4, a5)
    : (mode == 2) ? raster_ellipse_limit(a1, a2, a3)
    : (mode == 3) ? raster_frame_bytes(a1, a2)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
