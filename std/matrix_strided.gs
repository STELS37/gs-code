// Canonical opt-in GS standard-library scalar geometry for ordinary local matrices.
// No pointer, byte geometry, storage, allocation or borrowed lifetime operation occurs here.

/// Return the minimum source extent in elements for a row-major rectangular view with physical row stride.
/// Rows, columns, stride and capacity must be nonnegative i64. Either zero axis is valid empty geometry.
/// Nonempty views require stride >= columns. Padding after the final row is not part of the footprint.
/// Return -1 for invalid geometry or insufficient capacity; guard capacity before multiply/add.
fn std_matrix_strided_extent_v1(rows:int,cols:int,stride:int,capacity:int)->int =
  rows<0 || cols<0 || stride<0 || capacity<0 ? -1 :
  rows==0 || cols==0 ? 0 :
  stride<cols || cols>capacity ? -1 :
  rows==1 ? cols :
  rows-1>(capacity-cols)/stride ? -1 : (rows-1)*stride+cols;

/// Return the zero-based source element index for a logical coordinate, or -1 for an invalid geometry or coordinate.
/// Row and column refer to the physical row-major view; capacity is an element extent relative to its origin.
/// Source element storage is not accessed. Admissible coordinates have offsets strictly inside the validated extent.
fn std_matrix_strided_index_v1(rows:int,cols:int,stride:int,capacity:int,row:int,col:int)->int =
  std_matrix_strided_extent_v1(rows,cols,stride,capacity)<0 ? -1 :
  row<0 || row>=rows || col<0 || col>=cols ? -1 : row*stride+col;

/// Return the source element index for a transpose of the same physical view, or -1 for invalid geometry or coordinate.
/// Rows, columns and stride describe the original physical view; logical coordinates now span columns x rows.
/// No data is physically transposed and no storage is touched.
fn std_matrix_strided_transposed_index_v1(rows:int,cols:int,stride:int,capacity:int,row:int,col:int)->int =
  std_matrix_strided_index_v1(rows,cols,stride,capacity,col,row);
