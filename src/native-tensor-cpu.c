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
#include <omp.h>
#include <limits.h>

#ifndef GS_TENSOR_BUILD_ID
#error Missing build identity
#endif
#define TARGET(x) __attribute__((target(x)))
typedef void (*mm_fn)(const float*,const float*,float*,size_t,size_t,size_t,int);
typedef float (*dot_fn)(const float*,const float*,size_t);
static void mm_scalar(const float *a,const float *b,float *out,size_t m,size_t k,size_t n,int accumulate){
  if(!accumulate)memset(out,0,m*n*sizeof(float));
  for(size_t i=0;i<m;i++)for(size_t t=0;t<k;t++){
    float x=a[i*k+t];
    for(size_t j=0;j<n;j++)out[i*n+j]=out[i*n+j]+x*b[t*n+j];
  }
}
static float dot_scalar(const float *a,const float *b,size_t n){
  float x=0.0f;for(size_t i=0;i<n;i++)x=x+a[i]*b[i];return x;
}
#define MM_VECTOR(NAME,ATTR,VEC,W,ZERO,SET,LOAD,STORE,MUL,ADD) \
static TARGET(ATTR) void mm_##NAME(const float *a,const float *b,float *out,size_t m,size_t k,size_t n,int accumulate){ \
  for(size_t i=0;i<m;i++){ \
    size_t j=0; \
    for(;n-j>=W;j+=W){ \
      VEC sum=accumulate?LOAD(out+i*n+j):ZERO(); \
      for(size_t t=0;t<k;t++)sum=ADD(sum,MUL(SET(a[i*k+t]),LOAD(b+t*n+j))); \
      STORE(out+i*n+j,sum); \
    } \
    for(;j<n;j++){float sum=accumulate?out[i*n+j]:0.0f;for(size_t t=0;t<k;t++)sum=sum+a[i*k+t]*b[t*n+j];out[i*n+j]=sum;} \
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
  size_t argc=8,m,k,n,mode,al,bl,ol; napi_value argv[8]; float *a,*b,*out;bool accumulate=false;
  if(napi_get_cb_info(env,info,&argc,argv,NULL,NULL)!=napi_ok||(argc!=7&&argc!=8)||
     (argc==8&&napi_get_value_bool(env,argv[7],&accumulate)!=napi_ok)||
     !view(env,argv[0],&a,&al)||!view(env,argv[1],&b,&bl)||!view(env,argv[2],&out,&ol)||
     !dimension(env,argv[3],&m,0)||!dimension(env,argv[4],&k,0)||!dimension(env,argv[5],&n,0)||
     !dimension(env,argv[6],&mode,1)||mode>2||!available((int)mode)||
     !exact_size(m,k,al)||!exact_size(k,n,bl)||!exact_size(m,n,ol)||
     overlap(a,al,out,ol)||overlap(b,bl,out,ol))
    return error(env,"GS invalid native matmul buffers, shape or CPU target");
  if(!environment_ok())return error(env,"GS incompatible CPU floating-point environment");
  mm_fn fn=mode==2?mm_avx512:mode==1?mm_avx2:mm_scalar;fn(a,b,out,m,k,n,accumulate);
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

/* Packed storage is independent of the f32 mathematical value. Decode only
 * a scalar or a short register tile, never a full expanded weight matrix. */
enum { GS_FP16=0, GS_BF16=1, GS_INT8=2, GS_INT4=3 };
static float packed_word(uint16_t word,int format){
  uint32_t raw;
  if(format==GS_BF16)raw=(uint32_t)word<<16;
  else{
    uint32_t sign=((uint32_t)word&0x8000u)<<16,exp=(word>>10)&31u,man=word&1023u;
    if(exp==0){float v=(float)man*0x1p-24f;return sign?-v:v;}
    raw=sign|(exp==31?0x7f800000u:(exp+112u)<<23)|(man<<13);
  }
  float value;memcpy(&value,&raw,sizeof(value));return value;
}
static inline float packed_at(const uint8_t *data,const float *scales,size_t index,int format,size_t group){
  if(format<=GS_BF16)return packed_word((uint16_t)data[2*index]|(uint16_t)data[2*index+1]<<8,format);
  unsigned code=format==GS_INT8?data[index]:(data[index/2]>>(4*(index%2)))&15u;
  int signed_code=format==GS_INT8?(code<128?(int)code:(int)code-256):(code<8?(int)code:(int)code-16);
  return (float)signed_code*scales[index/group];
}
static void packed_mm_scalar(const float *a,const uint8_t *data,const float *scales,float *out,size_t m,size_t k,size_t n,int format,size_t group){
  memset(out,0,m*n*sizeof(float));
  for(size_t t=0;t<k;t++)for(size_t j=0;j<n;j++){
    float w=packed_at(data,scales,t*n+j,format,group);
    for(size_t i=0;i<m;i++)out[i*n+j]=out[i*n+j]+a[i*k+t]*w;
  }
}
#define PACKED_MM(NAME,ATTR,VEC,W,SET,LOAD,STORE,MUL,ADD) \
static TARGET(ATTR) void packed_mm_##NAME(const float *a,const uint8_t *data,const float *scales,float *out,size_t m,size_t k,size_t n,int format,size_t group){ \
  memset(out,0,m*n*sizeof(float)); \
  for(size_t t=0;t<k;t++){size_t j=0;float decoded[W]; \
    for(;n-j>=W;j+=W){ \
      for(size_t lane=0;lane<W;lane++)decoded[lane]=packed_at(data,scales,t*n+j+lane,format,group); \
      VEC w=LOAD(decoded); \
      for(size_t i=0;i<m;i++){float *dest=out+i*n+j;STORE(dest,ADD(LOAD(dest),MUL(SET(a[i*k+t]),w)));} \
    } \
    for(;j<n;j++){float w=packed_at(data,scales,t*n+j,format,group);for(size_t i=0;i<m;i++)out[i*n+j]=out[i*n+j]+a[i*k+t]*w;} \
  } \
}
PACKED_MM(avx2,"avx2",__m256,8,_mm256_set1_ps,_mm256_loadu_ps,_mm256_storeu_ps,_mm256_mul_ps,_mm256_add_ps)
PACKED_MM(avx512,"avx512f",__m512,16,_mm512_set1_ps,_mm512_loadu_ps,_mm512_storeu_ps,_mm512_mul_ps,_mm512_add_ps)
static int typed_view(napi_env e,napi_value v,napi_typedarray_type expected,void **ptr,size_t *size){
  napi_typedarray_type type;napi_value ab;size_t offset;
  *ptr=NULL;
  return napi_get_typedarray_info(e,v,&type,size,ptr,&ab,&offset)==napi_ok&&type==expected&&(*ptr||!*size);
}
static int byte_overlap(const void *a,size_t an,const void *b,size_t bn){
  uintptr_t x=(uintptr_t)a,y=(uintptr_t)b;
  if(!an||!bn)return 0;
  return x<=y?y-x<an:x-y<bn;
}
// GGML row storage, kept in its original column-major projection layout.
enum { GS_GGML_F32=4, GS_GGML_F16=5, GS_GGML_Q8_0=6, GS_GGML_Q4_K=7, GS_GGML_IQ4_NL=8, GS_GGML_BF16=9 };
static int ggml_layout(size_t format,size_t *elements,size_t *bytes){
  switch(format){
    case GS_GGML_F32:*elements=1;*bytes=4;return 1;
    case GS_GGML_F16:case GS_GGML_BF16:*elements=1;*bytes=2;return 1;
    case GS_GGML_Q8_0:*elements=32;*bytes=34;return 1;
    case GS_GGML_Q4_K:*elements=256;*bytes=144;return 1;
    case GS_GGML_IQ4_NL:*elements=32;*bytes=18;return 1;
    default:return 0;
  }
}
static inline uint16_t ggml_le16(const uint8_t *p){return (uint16_t)p[0]|(uint16_t)p[1]<<8;}
static void ggml_decode_block(const uint8_t *p,float *out,int format){
  if(format==GS_GGML_F32){
    uint32_t u=(uint32_t)p[0]|(uint32_t)p[1]<<8|(uint32_t)p[2]<<16|(uint32_t)p[3]<<24;
    memcpy(out,&u,sizeof(u));return;
  }
  const float d=packed_word(ggml_le16(p),format==GS_GGML_BF16?GS_BF16:GS_FP16);
  if(format==GS_GGML_F16||format==GS_GGML_BF16){out[0]=d;return;}
  if(format==GS_GGML_Q8_0){
    for(size_t i=0;i<32;i++){int q=p[2+i];out[i]=d*(float)(q<128?q:q-256);}
    return;
  }
  if(format==GS_GGML_IQ4_NL){
    static const int8_t table[16]={-127,-104,-83,-65,-49,-35,-22,-10,1,13,25,38,53,69,89,113};
    for(size_t j=0;j<16;j++){uint8_t q=p[2+j];out[j]=d*(float)table[q&15];out[16+j]=d*(float)table[q>>4];}
    return;
  }
  const float dmin=packed_word(ggml_le16(p+2),GS_FP16);
  const uint8_t *s=p+4;
  for(size_t g=0;g<8;g++){
    unsigned sc=g<4?s[g]&63u:(s[g+4]&15u)|((unsigned)(s[g-4]>>6)<<4);
    unsigned mn=g<4?s[g+4]&63u:(s[g+4]>>4)|((unsigned)(s[g]>>6)<<4);
    const float ds=d*(float)sc,dm=dmin*(float)mn;
    const uint8_t *q=p+16+(g/2)*32;
    for(size_t j=0;j<32;j++)out[g*32+j]=ds*(float)((q[j]>>(4*(g%2)))&15u)-dm;
  }
}
typedef float (*ggml_acc_fn)(float,const float*,const float*,size_t);
static float ggml_acc_scalar(float sum,const float *a,const float *b,size_t n){
  for(size_t i=0;i<n;i++){sum=sum+a[i]*b[i];}
  return sum;
}
#define GGML_ACC(NAME,ATTR,W,VEC,LOAD,STORE,MUL) \
static TARGET(ATTR) float ggml_acc_##NAME(float sum,const float *a,const float *b,size_t n){ \
  size_t i=0;float products[W]; \
  for(;n-i>=W;i+=W){STORE(products,MUL(LOAD(a+i),LOAD(b+i)));for(size_t j=0;j<W;j++)sum=sum+products[j];} \
  for(;i<n;i++){sum=sum+a[i]*b[i];} \
  return sum; \
}
GGML_ACC(avx2,"avx2",8,__m256,_mm256_loadu_ps,_mm256_storeu_ps,_mm256_mul_ps)
GGML_ACC(avx512,"avx512f",16,__m512,_mm512_loadu_ps,_mm512_storeu_ps,_mm512_mul_ps)
/* Exact quantized projection: eight output columns are independent SIMD lanes.
 * Decode the original 32-value blocks in registers, transpose eight products
 * at a time, and add t=0..k-1 to each lane. Unlike a horizontal dot reduction
 * this retains the specified rounding sequence even for cancellation,
 * subnormals, signed zero and non-finite operands. No weight repacking. */
static TARGET("avx2") inline void transpose8(__m256 v[8]){
  __m256 a0=_mm256_unpacklo_ps(v[0],v[1]),a1=_mm256_unpackhi_ps(v[0],v[1]);
  __m256 a2=_mm256_unpacklo_ps(v[2],v[3]),a3=_mm256_unpackhi_ps(v[2],v[3]);
  __m256 a4=_mm256_unpacklo_ps(v[4],v[5]),a5=_mm256_unpackhi_ps(v[4],v[5]);
  __m256 a6=_mm256_unpacklo_ps(v[6],v[7]),a7=_mm256_unpackhi_ps(v[6],v[7]);
  __m256 b0=_mm256_shuffle_ps(a0,a2,0x44),b1=_mm256_shuffle_ps(a0,a2,0xee);
  __m256 b2=_mm256_shuffle_ps(a1,a3,0x44),b3=_mm256_shuffle_ps(a1,a3,0xee);
  __m256 b4=_mm256_shuffle_ps(a4,a6,0x44),b5=_mm256_shuffle_ps(a4,a6,0xee);
  __m256 b6=_mm256_shuffle_ps(a5,a7,0x44),b7=_mm256_shuffle_ps(a5,a7,0xee);
  v[0]=_mm256_permute2f128_ps(b0,b4,0x20);v[4]=_mm256_permute2f128_ps(b0,b4,0x31);
  v[1]=_mm256_permute2f128_ps(b1,b5,0x20);v[5]=_mm256_permute2f128_ps(b1,b5,0x31);
  v[2]=_mm256_permute2f128_ps(b2,b6,0x20);v[6]=_mm256_permute2f128_ps(b2,b6,0x31);
  v[3]=_mm256_permute2f128_ps(b3,b7,0x20);v[7]=_mm256_permute2f128_ps(b3,b7,0x31);
}
/* A physical group of 32 weights is shared by all three block codecs.
 * Keep the format-specific addressing and scale decoding outside the
 * eight-position inner loop. In multi-row prefill the transpose of the
 * decoded tile is shared by up to four activation rows. */
static TARGET("avx2") __attribute__((always_inline)) inline void ggml_quant_tile(const float *a,const uint8_t *data,float *out,size_t m,size_t k,size_t n,size_t j,int format){
  const size_t rowbytes=format==GS_GGML_Q8_0?k/32*34:format==GS_GGML_IQ4_NL?k/32*18:k/256*144;
  const __m256i nibble=_mm256_set1_epi32(15);
  const __m128i iq4=_mm_setr_epi8(-127,-104,-83,-65,-49,-35,-22,-10,1,13,25,38,53,69,89,113);
  for(size_t i=0;i<m;i+=4){
    const size_t batch=m-i<4?m-i:4;
    __m256 sum[4]={_mm256_setzero_ps(),_mm256_setzero_ps(),_mm256_setzero_ps(),_mm256_setzero_ps()};
    const float *x=a+i*k;
    for(size_t t=0;t<k;t+=32){
      const uint8_t *rows[8];__m256 scale[8],minimum[8];
      const unsigned q4group=(unsigned)(t%256/32);
      for(size_t c=0;c<8;c++){
        const uint8_t *row=data+(j+c)*rowbytes;
        if(format==GS_GGML_Q4_K){
          const uint8_t *b=row+t/256*144,*s=b+4;
          const unsigned g=q4group;
          const unsigned sc=g<4?s[g]&63u:(s[g+4]&15u)|((unsigned)(s[g-4]>>6)<<4);
          const unsigned mn=g<4?s[g+4]&63u:(s[g+4]>>4)|((unsigned)(s[g]>>6)<<4);
          scale[c]=_mm256_set1_ps(packed_word(ggml_le16(b),GS_FP16)*(float)sc);
          minimum[c]=_mm256_set1_ps(packed_word(ggml_le16(b+2),GS_FP16)*(float)mn);
          rows[c]=b+16+(g/2)*32;
        }else{
          const uint8_t *b=row+t/32*(format==GS_GGML_Q8_0?34:18);
          scale[c]=_mm256_set1_ps(packed_word(ggml_le16(b),GS_FP16));rows[c]=b+2;
        }
      }
      for(size_t g=0;g<32;g+=8){
        const __m256 xv=batch==1?_mm256_loadu_ps(x+t+g):_mm256_setzero_ps();
        __m256 p[8];
        for(size_t c=0;c<8;c++){
          const size_t offset=format==GS_GGML_IQ4_NL?g%16:g;
          const __m128i q=_mm_loadl_epi64((const __m128i*)(rows[c]+offset));
          __m256 w;
          if(format==GS_GGML_Q8_0){
            w=_mm256_mul_ps(scale[c],_mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(q)));
          }else if(format==GS_GGML_IQ4_NL){
            const __m128i code=_mm_and_si128(g>=16?_mm_srli_epi16(q,4):q,_mm_set1_epi8(15));
            const __m128i decoded=_mm_shuffle_epi8(iq4,code);
            w=_mm256_mul_ps(scale[c],_mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(decoded)));
          }else{
            const __m256i q32=_mm256_cvtepu8_epi32(q);
            const __m256i code=_mm256_and_si256(q4group%2?_mm256_srli_epi32(q32,4):q32,nibble);
            w=_mm256_sub_ps(_mm256_mul_ps(scale[c],_mm256_cvtepi32_ps(code)),minimum[c]);
          }
          p[c]=batch==1?_mm256_mul_ps(xv,w):w;
        }
        transpose8(p);
        if(batch==1)for(size_t t0=0;t0<8;t0++)sum[0]=_mm256_add_ps(sum[0],p[t0]);
        else for(size_t r=0;r<batch;r++)for(size_t t0=0;t0<8;t0++)
          sum[r]=_mm256_add_ps(sum[r],_mm256_mul_ps(_mm256_set1_ps(x[r*k+t+g+t0]),p[t0]));
      }
    }
    for(size_t r=0;r<batch;r++)_mm256_storeu_ps(out+(i+r)*n+j,sum[r]);
  }
}
#define GGML_TILE(NAME,FORMAT) \
static TARGET("avx2") void ggml_##NAME##_tile(const float *a,const uint8_t *data,float *out,size_t m,size_t k,size_t n,size_t j){ggml_quant_tile(a,data,out,m,k,n,j,FORMAT);}
GGML_TILE(q8,GS_GGML_Q8_0)
GGML_TILE(q4k,GS_GGML_Q4_K)
GGML_TILE(iq4,GS_GGML_IQ4_NL)
/* Transpose compact codes before widening. An 8x8 byte tile needs only
 * four 128-bit output registers (two consecutive input positions each).
 * Every FP32 lane still accumulates one output column in increasing k. */
static TARGET("avx2") inline void transpose8bytes(const __m128i v[8],__m128i r[4]){
  const __m128i a0=_mm_unpacklo_epi8(v[0],v[1]),a1=_mm_unpacklo_epi8(v[2],v[3]),
    a2=_mm_unpacklo_epi8(v[4],v[5]),a3=_mm_unpacklo_epi8(v[6],v[7]);
  const __m128i b0=_mm_unpacklo_epi16(a0,a1),b1=_mm_unpackhi_epi16(a0,a1),
    b2=_mm_unpacklo_epi16(a2,a3),b3=_mm_unpackhi_epi16(a2,a3);
  r[0]=_mm_unpacklo_epi32(b0,b2);r[1]=_mm_unpackhi_epi32(b0,b2);
  r[2]=_mm_unpacklo_epi32(b1,b3);r[3]=_mm_unpackhi_epi32(b1,b3);
}
static TARGET("avx2") inline void transpose8words(__m128i v[8]){
  __m128i a[8],b[8];
  for(size_t i=0;i<8;i+=2){a[i]=_mm_unpacklo_epi16(v[i],v[i+1]);a[i+1]=_mm_unpackhi_epi16(v[i],v[i+1]);}
  for(size_t i=0;i<8;i+=4){
    b[i]=_mm_unpacklo_epi32(a[i],a[i+2]);b[i+1]=_mm_unpackhi_epi32(a[i],a[i+2]);
    b[i+2]=_mm_unpacklo_epi32(a[i+1],a[i+3]);b[i+3]=_mm_unpackhi_epi32(a[i+1],a[i+3]);
  }
  for(size_t i=0;i<4;i++){v[2*i]=_mm_unpacklo_epi64(b[i],b[i+4]);v[2*i+1]=_mm_unpackhi_epi64(b[i],b[i+4]);}
}
/* Float16 conversions are exact for every finite half value; signaling
 * NaNs may become quiet NaNs, as in the reference. The existing CPU
 * environment check requires nearest-even rounding and gradual underflow.
 * F16C is a separately detected capability, not inferred from AVX2. */
static TARGET("avx2,f16c") __attribute__((always_inline)) inline void ggml_compact_tile(
    const float *a,const uint8_t *data,float *out,size_t m,size_t k,size_t n,size_t j,int format){
  const size_t rowbytes=format==GS_GGML_Q8_0?k/32*34:format==GS_GGML_IQ4_NL?k/32*18:k/256*144;
  const __m128i mask=_mm_set1_epi8(15),
    iq4=_mm_setr_epi8(-127,-104,-83,-65,-49,-35,-22,-10,1,13,25,38,53,69,89,113);
  for(size_t i=0;i<m;i+=4){
    const size_t batch=m-i<4?m-i:4;
    __m256 sum[4]={_mm256_setzero_ps(),_mm256_setzero_ps(),_mm256_setzero_ps(),_mm256_setzero_ps()};
    for(size_t t=0;t<k;t+=32){
      const size_t group=t%256/32;
      uint16_t dh[8],mh[8];
      int32_t sc[8],mn[8];
      const uint8_t *rows[8];
      for(size_t c=0;c<8;c++){
        const uint8_t *row=data+(j+c)*rowbytes;
        if(format==GS_GGML_Q4_K){
          const uint8_t *b=row+t/256*144,*s=b+4;
          dh[c]=ggml_le16(b);mh[c]=ggml_le16(b+2);
          sc[c]=group<4?s[group]&63u:(s[group+4]&15u)|((unsigned)(s[group-4]>>6)<<4);
          mn[c]=group<4?s[group+4]&63u:(s[group+4]>>4)|((unsigned)(s[group]>>6)<<4);
          rows[c]=b+16+(group/2)*32;
        }else{
          const uint8_t *b=row+t/32*(format==GS_GGML_Q8_0?34:18);
          dh[c]=ggml_le16(b);rows[c]=b+2;
        }
      }
      __m256 scale=_mm256_cvtph_ps(_mm_loadu_si128((const __m128i*)dh)),minimum=_mm256_setzero_ps();
      if(format==GS_GGML_Q4_K){
        scale=_mm256_mul_ps(scale,_mm256_cvtepi32_ps(_mm256_loadu_si256((const __m256i*)sc)));
        minimum=_mm256_mul_ps(_mm256_cvtph_ps(_mm_loadu_si128((const __m128i*)mh)),_mm256_cvtepi32_ps(_mm256_loadu_si256((const __m256i*)mn)));
      }
      for(size_t g=0;g<32;g+=8){
        __m128i codes[8],pairs[4];
        const size_t offset=format==GS_GGML_IQ4_NL?g%16:g;
        for(size_t c=0;c<8;c++)codes[c]=_mm_loadl_epi64((const __m128i*)(rows[c]+offset));
        transpose8bytes(codes,pairs);
        for(size_t z=0;z<4;z++){
          __m128i q=pairs[z];
          if(format==GS_GGML_Q4_K)q=_mm_and_si128(group%2?_mm_srli_epi16(q,4):q,mask);
          else if(format==GS_GGML_IQ4_NL)q=_mm_shuffle_epi8(iq4,_mm_and_si128(g>=16?_mm_srli_epi16(q,4):q,mask));
          __m256 w0=_mm256_mul_ps(scale,_mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(q)));
          __m256 w1=_mm256_mul_ps(scale,_mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(_mm_srli_si128(q,8))));
          if(format==GS_GGML_Q4_K){w0=_mm256_sub_ps(w0,minimum);w1=_mm256_sub_ps(w1,minimum);}
          const size_t pos=t+g+2*z;
          for(size_t r=0;r<batch;r++){
            const float *x=a+(i+r)*k+pos;
            sum[r]=_mm256_add_ps(sum[r],_mm256_mul_ps(_mm256_set1_ps(x[0]),w0));
            sum[r]=_mm256_add_ps(sum[r],_mm256_mul_ps(_mm256_set1_ps(x[1]),w1));
          }
        }
      }
    }
    for(size_t r=0;r<batch;r++)_mm256_storeu_ps(out+(i+r)*n+j,sum[r]);
  }
}
/* Original-layout non-block matrices use the same column-lane scheme.
 * For 16-bit matrices transpose the words before conversion; FP32 uses
 * the existing float transpose. Tail elements preserve the scalar order. */
static TARGET("avx2,f16c") __attribute__((always_inline)) inline void ggml_plain_tile(
    const float *a,const uint8_t *data,float *out,size_t m,size_t k,size_t n,size_t j,int format){
  const size_t bytes=format==GS_GGML_F32?4:2,rowbytes=k*bytes;
  for(size_t i=0;i<m;i+=4){
    const size_t batch=m-i<4?m-i:4;
    __m256 sum[4]={_mm256_setzero_ps(),_mm256_setzero_ps(),_mm256_setzero_ps(),_mm256_setzero_ps()};
    size_t t=0;
    for(;k-t>=8;t+=8){
      __m256 w[8];
      if(format==GS_GGML_F32){
        for(size_t c=0;c<8;c++)w[c]=_mm256_castsi256_ps(_mm256_loadu_si256((const __m256i*)(data+(j+c)*rowbytes+t*4)));
        transpose8(w);
      }else{
        __m128i v[8];
        for(size_t c=0;c<8;c++)v[c]=_mm_loadu_si128((const __m128i*)(data+(j+c)*rowbytes+t*2));
        transpose8words(v);
        for(size_t g=0;g<8;g++)w[g]=format==GS_GGML_F16?_mm256_cvtph_ps(v[g]):
          _mm256_castsi256_ps(_mm256_slli_epi32(_mm256_cvtepu16_epi32(v[g]),16));
      }
      for(size_t g=0;g<8;g++)for(size_t r=0;r<batch;r++)
        sum[r]=_mm256_add_ps(sum[r],_mm256_mul_ps(_mm256_set1_ps(a[(i+r)*k+t+g]),w[g]));
    }
    for(size_t r=0;r<batch;r++)_mm256_storeu_ps(out+(i+r)*n+j,sum[r]);
    for(;t<k;t++)for(size_t c=0;c<8;c++){
      float w;ggml_decode_block(data+(j+c)*rowbytes+t*bytes,&w,format);
      for(size_t r=0;r<batch;r++)out[(i+r)*n+j+c]+=a[(i+r)*k+t]*w;
    }
  }
}
#define GGML_COMPACT(NAME,FORMAT,FN) \
static TARGET("avx2,f16c") void ggml_##NAME##_compact(const float *a,const uint8_t *data,float *out,size_t m,size_t k,size_t n,size_t j){FN(a,data,out,m,k,n,j,FORMAT);}
GGML_COMPACT(q8,GS_GGML_Q8_0,ggml_compact_tile)
GGML_COMPACT(q4k,GS_GGML_Q4_K,ggml_compact_tile)
GGML_COMPACT(iq4,GS_GGML_IQ4_NL,ggml_compact_tile)
GGML_COMPACT(f32,GS_GGML_F32,ggml_plain_tile)
GGML_COMPACT(f16,GS_GGML_F16,ggml_plain_tile)
GGML_COMPACT(bf16,GS_GGML_BF16,ggml_plain_tile)
typedef void (*ggml_tile_fn)(const float*,const uint8_t*,float*,size_t,size_t,size_t,size_t);
// Variant 1 reproduces the prior float-transpose path. Variant 2
// requests the compact-code path when hardware admits it. Automatic
// selection uses the measured format/shape policy, with portable fallback.
static ggml_tile_fn ggml_compact_for(int format){
  switch(format){
    case GS_GGML_Q8_0:return ggml_q8_compact;
    case GS_GGML_Q4_K:return ggml_q4k_compact;
    case GS_GGML_IQ4_NL:return ggml_iq4_compact;
    case GS_GGML_F32:return ggml_f32_compact;
    case GS_GGML_F16:return ggml_f16_compact;
    case GS_GGML_BF16:return ggml_bf16_compact;
    default:return NULL;
  }
}
static ggml_tile_fn ggml_tile_for(int format,int mode,size_t m,size_t n,size_t variant){
  if(!mode||n<8||!__builtin_cpu_supports("avx2"))return NULL;
  if(variant!=1&&__builtin_cpu_supports("f16c"))return ggml_compact_for(format);
  if(m>16)return NULL;
  return format==GS_GGML_Q8_0?ggml_q8_tile:format==GS_GGML_Q4_K?ggml_q4k_tile:format==GS_GGML_IQ4_NL?ggml_iq4_tile:NULL;
}

static void ggml_range(const float *a,const uint8_t *data,float *out,size_t m,size_t k,size_t n,int format,int mode,size_t elements,size_t bytes,size_t begin,size_t end,ggml_tile_fn tile){
  const size_t rowbytes=k/elements*bytes;
  const ggml_acc_fn acc=mode==2?ggml_acc_avx512:mode==1?ggml_acc_avx2:ggml_acc_scalar;
  size_t j=begin;
  if(tile)for(;end-j>=8;j+=8)tile(a,data,out,m,k,n,j);
  // A single bounded decoded tile per output column; accumulate across
  // tiles in original index order. Never allocate a dense weight matrix.
  float block[256];
  for(;j<end;j++){
    for(size_t i=0;i<m;i++)out[i*n+j]=0.0f;
    const uint8_t *row=data+j*rowbytes;
    for(size_t t=0;t<k;){
      size_t width=k-t<256?k-t:256;
      for(size_t u=0;u<width;u+=elements)ggml_decode_block(row+(t+u)/elements*bytes,block+u,format);
      for(size_t i=0;i<m;i++)out[i*n+j]=acc(out[i*n+j],a+i*k+t,block,width);
      t+=width;
    }
  }
}

/* Resource placement is independent of numeric policy. Each worker owns
 * complete output columns; no partial reductions or cross-worker sums. */
static unsigned ggml_mm(const float *a,const uint8_t *data,float *out,size_t m,size_t k,size_t n,int format,int mode,size_t elements,size_t bytes,unsigned threads,ggml_tile_fn tile){
  const size_t width=tile?8:1,units=n/width+(n%width!=0);
  if(threads>units)threads=(unsigned)units;
  if(threads<=1){ggml_range(a,data,out,m,k,n,format,mode,elements,bytes,0,n,tile);return 1;}
  unsigned actual=1;
  const unsigned mxcsr=_mm_getcsr();
  #pragma omp parallel num_threads(threads) shared(actual)
  {
    const unsigned id=(unsigned)omp_get_thread_num(),team=(unsigned)omp_get_num_threads();
    const unsigned prior=_mm_getcsr();
    _mm_setcsr(mxcsr);
    if(id==0)actual=team;
    // Partition units using quotient/remainder, avoiding intermediate
    // multiplication overflow and retaining contiguous column ownership.
    const size_t q=units/team,r=units%team,start=(id*q+(id<r?id:r))*width,
      finish=start+(q+(id<r))*width;
    ggml_range(a,data,out,m,k,n,format,mode,elements,bytes,start<n?start:n,finish<n?finish:n,tile);
    _mm_setcsr(prior);
  }
  return actual;
}

static napi_value packed_matmul(napi_env env,napi_callback_info info){
  size_t argc=12,m,k,n,format,group,mode,al,dl,sl,ol,total,threads=1,variant=0;
  napi_value argv[12];float *a,*out;void *data,*scales;
  if(napi_get_cb_info(env,info,&argc,argv,NULL,NULL)!=napi_ok||(argc<10||argc>12)||
     (argc>=11&&(!dimension(env,argv[10],&threads,0)||threads>INT_MAX))||
     (argc==12&&(!dimension(env,argv[11],&variant,1)||variant>2))||
     !view(env,argv[0],&a,&al)||!typed_view(env,argv[1],napi_uint8_array,&data,&dl)||
     !typed_view(env,argv[2],napi_float32_array,&scales,&sl)||!view(env,argv[3],&out,&ol)||
     !dimension(env,argv[4],&m,0)||!dimension(env,argv[5],&k,0)||!dimension(env,argv[6],&n,0)||
     !dimension(env,argv[7],&format,1)||format>9||!dimension(env,argv[8],&group,1)||
     !dimension(env,argv[9],&mode,1)||mode>2||!available((int)mode)||
     !exact_size(m,k,al)||!exact_size(m,n,ol)||k>SIZE_MAX/n)
    return error(env,"GS invalid packed matmul buffers, shape or CPU target");
  total=k*n;
  size_t block_elements=0,block_bytes=0;
  if(format>=GS_GGML_F32){
    if(!ggml_layout(format,&block_elements,&block_bytes)||group||sl||k%block_elements||
       total/block_elements>SIZE_MAX/block_bytes||dl!=total/block_elements*block_bytes)
      return error(env,"GS invalid GGML matmul storage layout");
  }
  if((format<=GS_BF16&&(group!=0||sl!=0||total>SIZE_MAX/2||dl!=2*total))||
     (format>=GS_INT8&&format<=GS_INT4&&(group==0||sl!=1+(total-1)/group||dl!=(format==GS_INT8?total:total/2+total%2)))||
     sl>SIZE_MAX/sizeof(float)||byte_overlap(a,al*sizeof(float),out,ol*sizeof(float))||
     byte_overlap(data,dl,out,ol*sizeof(float))||byte_overlap(scales,sl*sizeof(float),out,ol*sizeof(float)))
    return error(env,"GS invalid packed matmul storage layout");
  if(!environment_ok())return error(env,"GS incompatible CPU floating-point environment");
  unsigned used=1;
  ggml_tile_fn tile=ggml_tile_for((int)format,(int)mode,m,n,variant);
  if(format>=GS_GGML_F32)used=ggml_mm(a,data,out,m,k,n,(int)format,(int)mode,block_elements,block_bytes,(unsigned)threads,tile);
  else if(mode==2)packed_mm_avx512(a,data,scales,out,m,k,n,(int)format,group);
  else if(mode==1)packed_mm_avx2(a,data,scales,out,m,k,n,(int)format,group);
  else packed_mm_scalar(a,data,scales,out,m,k,n,(int)format,group);
  napi_value result,v;napi_create_object(env,&result);
  napi_create_uint32(env,used,&v);napi_set_named_property(env,result,"threads",v);
  napi_create_uint32(env,tile?8:0,&v);napi_set_named_property(env,result,"tileColumns",v);
  napi_create_uint32(env,tile?(tile==ggml_compact_for((int)format)?2:1):0,&v);napi_set_named_property(env,result,"tileVariant",v);
  return result;
}

/* The recurrent state is key-major, with independent value rows. Each
 * lane keeps the same ordered dot products and rank-one update as JS.
 * A previous state may alias the next state exactly, but not partially. */
static void delta_scalar_rows(const float *q,const float *k,const float *v,const float *prior,float *next,float *out,const float *c,size_t d,size_t begin){
  const float beta=c[0],decay=c[1],qi=c[2],ki=c[3],scale=c[4],score=c[5];
  for(size_t row=begin;row<d;row++){
    float vk=0.0f,vq=0.0f;
    for(size_t col=0;col<d;col++){
      const float s=prior[col*d+row];
      vk=vk+s*k[col];vq=vq+s*q[col];
    }
    const float update=v[row]*beta-((vk*beta)*decay)*ki;
    out[row]=((vq*decay)*qi)*scale+update*score;
    for(size_t col=0;col<d;col++){
      const float value=decay*prior[col*d+row]+update*(k[col]*ki);
      next[col*d+row]=value>1e6f?1e6f:value< -1e6f?-1e6f:value;
    }
  }
}
#define DELTA_VECTOR(NAME,ATTR,W,VEC,ZERO,SET,LOAD,STORE,MUL,ADD,SUB,MIN,MAX) \
static TARGET(ATTR) void delta_##NAME(const float *q,const float *k,const float *v,const float *prior,float *next,float *out,const float *c,size_t d){ \
  const VEC beta=SET(c[0]),decay=SET(c[1]),qi=SET(c[2]),ki=SET(c[3]),scale=SET(c[4]),score=SET(c[5]),low=SET(-1e6f),high=SET(1e6f); \
  size_t row=0; \
  for(;d-row>=W;row+=W){ \
    VEC vk=ZERO(),vq=ZERO(); \
    for(size_t col=0;col<d;col++){ \
      const VEC s=LOAD(prior+col*d+row); \
      vk=ADD(vk,MUL(s,SET(k[col])));vq=ADD(vq,MUL(s,SET(q[col]))); \
    } \
    const VEC update=SUB(MUL(LOAD(v+row),beta),MUL(MUL(MUL(vk,beta),decay),ki)); \
    STORE(out+row,ADD(MUL(MUL(MUL(vq,decay),qi),scale),MUL(update,score))); \
    for(size_t col=0;col<d;col++){ \
      const VEC value=ADD(MUL(decay,LOAD(prior+col*d+row)),MUL(update,SET(k[col]*c[3]))); \
      STORE(next+col*d+row,MIN(high,MAX(low,value))); \
    } \
  } \
  delta_scalar_rows(q,k,v,prior,next,out,c,d,row); \
}
DELTA_VECTOR(avx2,"avx2",8,__m256,_mm256_setzero_ps,_mm256_set1_ps,_mm256_loadu_ps,_mm256_storeu_ps,_mm256_mul_ps,_mm256_add_ps,_mm256_sub_ps,_mm256_min_ps,_mm256_max_ps)
DELTA_VECTOR(avx512,"avx512f",16,__m512,_mm512_setzero_ps,_mm512_set1_ps,_mm512_loadu_ps,_mm512_storeu_ps,_mm512_mul_ps,_mm512_add_ps,_mm512_sub_ps,_mm512_min_ps,_mm512_max_ps)
/* Canonical GDN: each value lane updates its own state row. Decay is
 * rounded before retrieval, and readout uses the updated state. */
static void gdn_scalar_rows(const float *q,const float *k,const float *v,const float *prior,float *next,float *out,const float *c,size_t d,size_t begin){
  const float beta=c[0],decay=c[1],scale=c[4];
  for(size_t row=begin;row<d;row++){
    float sum=0.0f;
    for(size_t col=0;col<d;col++){
      const size_t at=col*d+row;
      const float s=prior[at]*decay;
      next[at]=s;sum=sum+s*k[col];
    }
    const float delta=(v[row]-sum)*beta;
    float y=0.0f;
    for(size_t col=0;col<d;col++){
      const size_t at=col*d+row;
      const float s=next[at]+k[col]*delta;
      next[at]=s;y=y+s*q[col];
    }
    out[row]=y*scale;
  }
}
#define GDN_VECTOR(NAME,ATTR,W,VEC,ZERO,SET,LOAD,STORE,MUL,ADD,SUB) \
static TARGET(ATTR) void gdn_##NAME(const float *q,const float *k,const float *v,const float *prior,float *next,float *out,const float *c,size_t d){ \
  const VEC beta=SET(c[0]),decay=SET(c[1]),scale=SET(c[4]); \
  size_t row=0; \
  for(;d-row>=W;row+=W){ \
    VEC sum=ZERO(); \
    for(size_t col=0;col<d;col++){ \
      const size_t at=col*d+row;const VEC s=MUL(LOAD(prior+at),decay); \
      STORE(next+at,s);sum=ADD(sum,MUL(s,SET(k[col]))); \
    } \
    const VEC delta=MUL(SUB(LOAD(v+row),sum),beta);VEC y=ZERO(); \
    for(size_t col=0;col<d;col++){ \
      const size_t at=col*d+row;const VEC s=ADD(LOAD(next+at),MUL(SET(k[col]),delta)); \
      STORE(next+at,s);y=ADD(y,MUL(s,SET(q[col]))); \
    } \
    STORE(out+row,MUL(y,scale)); \
  } \
  gdn_scalar_rows(q,k,v,prior,next,out,c,d,row); \
}
GDN_VECTOR(avx2,"avx2",8,__m256,_mm256_setzero_ps,_mm256_set1_ps,_mm256_loadu_ps,_mm256_storeu_ps,_mm256_mul_ps,_mm256_add_ps,_mm256_sub_ps)
GDN_VECTOR(avx512,"avx512f",16,__m512,_mm512_setzero_ps,_mm512_set1_ps,_mm512_loadu_ps,_mm512_storeu_ps,_mm512_mul_ps,_mm512_add_ps,_mm512_sub_ps)
static napi_value delta_head(napi_env env,napi_callback_info info){
  size_t argc=9,d,kl,vl,pl,nl,ol,cl,mode,variant=0;
  napi_value argv[9];float *q,*k,*v,*prior,*next,*out,*coeff;
  if(napi_get_cb_info(env,info,&argc,argv,NULL,NULL)!=napi_ok||(argc!=8&&argc!=9)||
     (argc==9&&(!dimension(env,argv[8],&variant,1)||variant>1))||
     !view(env,argv[0],&q,&d)||!view(env,argv[1],&k,&kl)||!view(env,argv[2],&v,&vl)||
     !view(env,argv[3],&prior,&pl)||!view(env,argv[4],&next,&nl)||!view(env,argv[5],&out,&ol)||!view(env,argv[6],&coeff,&cl)||
     !dimension(env,argv[7],&mode,1)||mode>2||!available((int)mode)||
     !d||kl!=d||vl!=d||ol!=d||cl!=6||!exact_size(d,d,pl)||nl!=pl||
     (prior!=next&&overlap(prior,pl,next,nl))||
     overlap(out,ol,prior,pl)||overlap(out,ol,next,nl)||
     overlap(out,ol,q,d)||overlap(out,ol,k,d)||overlap(out,ol,v,d)||overlap(out,ol,coeff,cl)||
     overlap(next,nl,q,d)||overlap(next,nl,k,d)||overlap(next,nl,v,d)||overlap(next,nl,coeff,cl))
    return error(env,"GS invalid recurrent delta buffers, shape or CPU target");
  if(!environment_ok())return error(env,"GS incompatible CPU floating-point environment");
  if(variant==1){
    if(mode==2)gdn_avx512(q,k,v,prior,next,out,coeff,d);
    else if(mode==1)gdn_avx2(q,k,v,prior,next,out,coeff,d);
    else gdn_scalar_rows(q,k,v,prior,next,out,coeff,d,0);
  }else if(mode==2)delta_avx512(q,k,v,prior,next,out,coeff,d);
  else if(mode==1)delta_avx2(q,k,v,prior,next,out,coeff,d);
  else delta_scalar_rows(q,k,v,prior,next,out,coeff,d,0);
  return result_void(env);
}

static napi_value capabilities(napi_env env,napi_callback_info info){
  (void)info;napi_value result,v;
  napi_create_object(env,&result);
  napi_create_string_utf8(env,GS_TENSOR_BUILD_ID,NAPI_AUTO_LENGTH,&v);napi_set_named_property(env,result,"buildId",v);
  napi_get_boolean(env,available(1),&v);napi_set_named_property(env,result,"avx2",v);
  napi_get_boolean(env,available(2),&v);napi_set_named_property(env,result,"avx512",v);
  napi_get_boolean(env,available(1)&&__builtin_cpu_supports("f16c"),&v);napi_set_named_property(env,result,"compactColumns",v);
  napi_get_boolean(env,environment_ok(),&v);napi_set_named_property(env,result,"environmentOk",v);
  return result;
}
NAPI_MODULE_INIT(){
  __builtin_cpu_init();
  napi_property_descriptor props[]={
    {"matmul",NULL,matmul,NULL,NULL,NULL,napi_default,NULL},
    {"scores",NULL,scores,NULL,NULL,NULL,napi_default,NULL},
    {"packedMatmul",NULL,packed_matmul,NULL,NULL,NULL,napi_default,NULL},
    {"deltaHead",NULL,delta_head,NULL,NULL,NULL,napi_default,NULL},
    {"capabilities",NULL,capabilities,NULL,NULL,NULL,napi_default,NULL}
  };
  if(napi_define_properties(env,exports,5,props)!=napi_ok)return error(env,"GS failed to register native tensor kernels");
  return exports;
}
