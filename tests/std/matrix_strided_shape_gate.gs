/// Independent small-geometry row offset model: repeatedly add stride rather than multiply or divide.
fn ms_ref_step(acc:int,i:int,stride:int)->int = acc+stride;

/// Independent small-geometry footprint before applying capacity. Only bounded small integers here.
fn ms_ref_extent(rows:int,cols:int,stride:int)->int =
  rows<0||cols<0||stride<0 ? -1 : rows==0||cols==0 ? 0 :
  stride<cols ? -1 : iterate(ms_ref_step,rows-1,cols,stride);

/// Independent bounded small coordinate model with repeated additions and direct capacity comparisons.
fn ms_ref_index(rows:int,cols:int,stride:int,cap:int,row:int,col:int)->int =
  let n=ms_ref_extent(rows,cols,stride) in
  cap<0||n<0||n>cap||row<0||row>=rows||col<0||col>=cols ? -1 :
  iterate(ms_ref_step,row,col,stride);

/// Exhaustive 9*9*13*106 small source extents including empty, short and exact capacities.
fn ms_small_shape(acc:int,i:int)->int =
  let cap=i%106 in let stride=(i/106)%13 in let cols=(i/1378)%9 in let rows=i/12402 in
  let size=ms_ref_extent(rows,cols,stride) in
  let expected=size<0||size>cap?-1:size in
  acc!=1||std_matrix_strided_extent_v1(rows,cols,stride,cap)!=expected ? 0 :
  stride!=cols ? 1 :
  std_matrix_dense_count_v1(rows,cols,cap)==expected ? 1 : 0;

/// All coordinate pairs -1..7 on 7*7*10 bounded physical shapes at zero, short, exact and extra capacity.
fn ms_small_index(acc:int,i:int)->int =
  let col=i%9-1 in let row=(i/9)%9-1 in let tier=(i/81)%4 in
  let stride=(i/324)%10 in let cols=(i/3240)%7 in let rows=i/22680 in
  let n=ms_ref_extent(rows,cols,stride) in
  let cap=tier==0?0:tier==1?n-1:tier==2?n:n+1 in
  let expected=ms_ref_index(rows,cols,stride,cap,row,col) in
  let transposed=ms_ref_index(rows,cols,stride,cap,col,row) in
  acc!=1||std_matrix_strided_index_v1(rows,cols,stride,cap,row,col)!=expected||
  std_matrix_strided_transposed_index_v1(rows,cols,stride,cap,row,col)!=transposed ? 0 :
  stride!=cols?1:std_matrix_dense_index_v1(rows,cols,cap,row,col)==expected?1:0;

/// Explicit padded example: 3x4 in stride 6, its transpose, exact minimum extent and dense neighbor.
fn ms_example()->int =
  std_matrix_strided_extent_v1(3,4,6,16)==16 &&
  std_matrix_strided_extent_v1(3,4,6,15)==-1 &&
  std_matrix_strided_index_v1(3,4,6,16,2,3)==15 &&
  std_matrix_strided_index_v1(3,4,6,16,1,1)==7 &&
  std_matrix_strided_transposed_index_v1(3,4,6,16,3,2)==15 &&
  std_matrix_strided_transposed_index_v1(3,4,6,16,1,2)==13 &&
  std_matrix_strided_index_v1(3,4,6,16,0,4)==-1 &&
  std_matrix_strided_transposed_index_v1(3,4,6,16,3,3)==-1 &&
  std_matrix_dense_count_v1(3,4,16)==12 &&
  std_matrix_dense_index_v1(3,4,16,2,3)==11 ? 1 : 0;

/// Ten exact signed boundary rejects: all four negative geometry lanes, including empty shapes, and both negative coordinates.
fn ms_negative_controls()->int =
  std_matrix_strided_extent_v1(-1,0,0,0)==-1 &&
  std_matrix_strided_extent_v1((-9223372036854775807-1),0,0,0)==-1 &&
  std_matrix_strided_extent_v1(0,-1,0,0)==-1 &&
  std_matrix_strided_extent_v1(0,(-9223372036854775807-1),0,0)==-1 &&
  std_matrix_strided_extent_v1(0,0,-1,0)==-1 &&
  std_matrix_strided_extent_v1(0,0,(-9223372036854775807-1),0)==-1 &&
  std_matrix_strided_extent_v1(0,0,0,-1)==-1 &&
  std_matrix_strided_extent_v1(0,0,0,(-9223372036854775807-1))==-1 &&
  std_matrix_strided_index_v1(3,4,6,16,(-9223372036854775807-1),0)==-1 &&
  std_matrix_strided_index_v1(3,4,6,16,0,(-9223372036854775807-1))==-1 ? 1 : 0;

/// Pure scalar mapped gate: all small shapes/coordinates, exact dense reduction and explicit padded example.
effect(exit) fn main()->int =
  sys_exit(iterate(ms_small_shape,111618,1)!=1?1:
    iterate(ms_small_index,158760,1)!=1?2:
    ms_example()!=1?3:ms_negative_controls()!=1?4:0);
