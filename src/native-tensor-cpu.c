/* Ordered binary32 kernels for the GS tensor numeric contract.
 * A SIMD lane represents an independent result column. Every lane receives
 * the same increasing reduction sequence as the reference, without FMA.
 * The score kernel vectorizes products, not the order of their accumulation.
 */
#include <node_api.h>
#include <stdint.h>
#include <stddef.h>
#include <math.h>
#include <string.h>
#include <immintrin.h>

#ifndef GS_TENSOR_BUILD_ID
#error Missing build identity
#endif
#define TARGET(x) __attribute__((target(x)))
typedef void (*mm_fn)(const float*,const float*,float*,size_t,size_t,size_t);
typedef float (*dot_fn)(const float*,const float*,size_t);
static void mm_scalar(const float *a,const float *b,float *out,size_t m,size_t k,size_t n){
  memset(out,0,m*n*sizeof(float));
  for(size_t i=0;i<m;i++)for(size_t t=0;t<k;t++){
    float x=a[i*k+t];
    for(size_t j=0;j<n;j++)out[i*n+j]=out[i*n+j]+x*b[t*n+j];
  }
}
static float dot_scalar(const float *a,const float *b,size_t n){
  float x=0.0f;for(size_t i=0;i<n;i++)x=x+a[i]*b[i];return x;
}
#define MM_VECTOR(NAME,ATTR,VEC,W,ZERO,SET,LOAD,STORE,MUL,ADD) \
static TARGET(ATTR) void mm_##NAME(const float *a,const float *b,float *out,size_t m,size_t k,size_t n){ \
  for(size_t i=0;i<m;i++){ \
    size_t j=0; \
    for(;n-j>=W;j+=W){ \
      VEC sum=ZERO(); \
      for(size_t t=0;t<k;t++)sum=ADD(sum,MUL(SET(a[i*k+t]),LOAD(b+t*n+j))); \
      STORE(out+i*n+j,sum); \
    } \
    for(;j<n;j++){float sum=0.0f;for(size_t t=0;t<k;t++)sum=sum+a[i*k+t]*b[t*n+j];out[i*n+j]=sum;} \
  } \
}
#define DOT_VECTOR(NAME,ATTR,VEC,W,LOAD,STORE,MUL) \
static TARGET(ATTR) float dot_##NAME(const float *a,const float *b,size_t n){ \
  float sum=0.0f,products[W];size_t i=0; \
  for(;n-i>=W;i+=W){STORE(products,MUL(LOAD(a+i),LOAD(b+i))); \
    for(size_t j=0;j<W;j++)sum=sum+products[j];} \
  for(;i<n;i++){sum=sum+a[i]*b[i];}return sum; \
}
MM_VECTOR(avx2,"avx2",__m256,8,_mm256_setzero_ps,_mm256_set1_ps,_mm256_loadu_ps,_mm256_storeu_ps,_mm256_mul_ps,_mm256_add_ps)
MM_VECTOR(avx512,"avx512f",__m512,16,_mm512_setzero_ps,_mm512_set1_ps,_mm512_loadu_ps,_mm512_storeu_ps,_mm512_mul_ps,_mm512_add_ps)
DOT_VECTOR(avx2,"avx2",__m256,8,_mm256_loadu_ps,_mm256_storeu_ps,_mm256_mul_ps)
DOT_VECTOR(avx512,"avx512f",__m512,16,_mm512_loadu_ps,_mm512_storeu_ps,_mm512_mul_ps)

static int available(int mode){
  return mode==0||(mode==1&&__builtin_cpu_supports("avx2"))||(mode==2&&__builtin_cpu_supports("avx512f"));
}
/* Reject a host environment that would silently change f32 semantics.
 * MXCSR bits: rounding mode (13-14), flush-to-zero (15), denormals-are-zero (6).
 */
static int environment_ok(void){return (_mm_getcsr()&0xE040u)==0;}
static napi_value error(napi_env env,const char *message){
  napi_throw_type_error(env,NULL,message);return NULL;
}
static int dimension(napi_env e,napi_value v,size_t *out,int zero){
  double n;
  if(napi_get_value_double(e,v,&n)!=napi_ok||!isfinite(n)||n<(zero?0:1)||n>UINT32_MAX||floor(n)!=n)return 0;
  *out=(size_t)n;return 1;
}
static int view(napi_env e,napi_value v,float **ptr,size_t *size){
  napi_typedarray_type type;void *p=NULL;napi_value ab;size_t offset;
  if(napi_get_typedarray_info(e,v,&type,size,&p,&ab,&offset)!=napi_ok||type!=napi_float32_array||!p)return 0;
  *ptr=p;return 1;
}
static int exact_size(size_t a,size_t b,size_t len){
  return b!=0&&a<=SIZE_MAX/b&&a*b==len&&len<=SIZE_MAX/sizeof(float);
}
static int overlap(const float *a,size_t an,const float *b,size_t bn){
  uintptr_t x=(uintptr_t)a,y=(uintptr_t)b;
  return x<=y?y-x<an*sizeof(float):x-y<bn*sizeof(float);
}
static napi_value result_void(napi_env env){napi_value v;napi_get_undefined(env,&v);return v;}
static napi_value matmul(napi_env env,napi_callback_info info){
  size_t argc=7,m,k,n,mode,al,bl,ol; napi_value argv[7]; float *a,*b,*out;
  if(napi_get_cb_info(env,info,&argc,argv,NULL,NULL)!=napi_ok||argc!=7||
     !view(env,argv[0],&a,&al)||!view(env,argv[1],&b,&bl)||!view(env,argv[2],&out,&ol)||
     !dimension(env,argv[3],&m,0)||!dimension(env,argv[4],&k,0)||!dimension(env,argv[5],&n,0)||
     !dimension(env,argv[6],&mode,1)||mode>2||!available((int)mode)||
     !exact_size(m,k,al)||!exact_size(k,n,bl)||!exact_size(m,n,ol)||
     overlap(a,al,out,ol)||overlap(b,bl,out,ol))
    return error(env,"GS invalid native matmul buffers, shape or CPU target");
  if(!environment_ok())return error(env,"GS incompatible CPU floating-point environment");
  mm_fn fn=mode==2?mm_avx512:mode==1?mm_avx2:mm_scalar;fn(a,b,out,m,k,n);
  return result_void(env);
}
/* q is one query row, k is row-major keys, out is one score row.
 * count is the admitted prefix length. The remainder is the canonical mask.
 */
static napi_value scores(napi_env env,napi_callback_info info){
  size_t argc=8,d,n,count,mode,ql,kl,ol;napi_value argv[8];float *q,*k,*out;double scale;
  if(napi_get_cb_info(env,info,&argc,argv,NULL,NULL)!=napi_ok||argc!=8||
     !view(env,argv[0],&q,&ql)||!view(env,argv[1],&k,&kl)||!view(env,argv[2],&out,&ol)||
     !dimension(env,argv[3],&d,0)||!dimension(env,argv[4],&n,0)||
     !dimension(env,argv[5],&count,1)||count>n||
     napi_get_value_double(env,argv[6],&scale)!=napi_ok||
     !dimension(env,argv[7],&mode,1)||mode>2||!available((int)mode)||
     ql!=d||ol!=n||!exact_size(n,d,kl)||overlap(q,ql,out,ol)||overlap(k,kl,out,ol))
    return error(env,"GS invalid native attention score buffers, shape or CPU target");
  if(!environment_ok())return error(env,"GS incompatible CPU floating-point environment");
  dot_fn fn=mode==2?dot_avx512:mode==1?dot_avx2:dot_scalar;
  for(size_t j=0;j<count;j++)out[j]=fn(q,k+j*d,d)*(float)scale;
  for(size_t j=count;j<n;j++)out[j]=-INFINITY;
  return result_void(env);
}
static napi_value capabilities(napi_env env,napi_callback_info info){
  (void)info;napi_value result,v;
  napi_create_object(env,&result);
  napi_create_string_utf8(env,GS_TENSOR_BUILD_ID,NAPI_AUTO_LENGTH,&v);napi_set_named_property(env,result,"buildId",v);
  napi_get_boolean(env,available(1),&v);napi_set_named_property(env,result,"avx2",v);
  napi_get_boolean(env,available(2),&v);napi_set_named_property(env,result,"avx512",v);
  napi_get_boolean(env,environment_ok(),&v);napi_set_named_property(env,result,"environmentOk",v);
  return result;
}
NAPI_MODULE_INIT(){
  __builtin_cpu_init();
  napi_property_descriptor props[]={
    {"matmul",NULL,matmul,NULL,NULL,NULL,napi_default,NULL},
    {"scores",NULL,scores,NULL,NULL,NULL,napi_default,NULL},
    {"capabilities",NULL,capabilities,NULL,NULL,NULL,napi_default,NULL}
  };
  if(napi_define_properties(env,exports,3,props)!=napi_ok)return error(env,"GS failed to register native tensor kernels");
  return exports;
}
