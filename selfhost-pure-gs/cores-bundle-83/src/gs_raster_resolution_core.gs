fn raster_scratch_bytes() -> int = 16384;

fn default_memory_budget() -> int = 134217728;

fn interactive_memory_budget() -> int = 16777216;

fn raster_frame_bytes(width: int, height: int) -> int =
    (width > 0) ? ((height > 0) ? (16384 + width * height * 4) : 0) : 0;

fn raster_request_valid(width: int, height: int, budget: int) -> int =
    (width > 0) ? ((height > 0) ? ((budget >= 16388) ? 1 : 0) : 0) : 0;

fn raster_fits_budget(width: int, height: int, budget: int) -> int =
    (raster_request_valid(width, height, budget) == 1)
        ? ((raster_frame_bytes(width, height) <= budget) ? 1 : 0)
        : 0;

fn raster_is_transposed(width: int, height: int) -> int =
    (height > width) ? 1 : 0;

fn raster_major_dim(width: int, height: int) -> int =
    (height > width) ? height : width;

fn raster_minor_dim(width: int, height: int) -> int =
    (height > width) ? width : height;

fn raster_budget_pixels(budget: int) -> int =
    (budget >= 16388) ? (budget - 16384) : 0;

fn raster_check_candidate(m: int, n: int, budget: int) -> int =
    (m > 0) ? ((n > 0) ? ((budget >= 16388) ? ((m * n * 4 <= budget - 16384) ? 1 : 0) : 0) : 0) : 0;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? raster_scratch_bytes()
    : (mode == 1) ? default_memory_budget()
    : (mode == 2) ? interactive_memory_budget()
    : (mode == 3) ? raster_frame_bytes(a1, a2)
    : (mode == 4) ? raster_fits_budget(a1, a2, a3)
    : (mode == 5) ? raster_request_valid(a1, a2, a3)
    : (mode == 6) ? raster_is_transposed(a1, a2)
    : (mode == 7) ? raster_major_dim(a1, a2)
    : (mode == 8) ? raster_minor_dim(a1, a2)
    : (mode == 9) ? raster_budget_pixels(a1)
    : (mode == 10) ? raster_check_candidate(a1, a2, a3)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
