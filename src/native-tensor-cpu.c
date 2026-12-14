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
static void ggml_mm(const float *a,const uint8_t *data,float *out,size_t m,size_t k,size_t n,int format,int mode,size_t elements,size_t bytes){
  const size_t rowbytes=k/elements*bytes;
  const ggml_acc_fn acc=mode==2?ggml_acc_avx512:mode==1?ggml_acc_avx2:ggml_acc_scalar;
  memset(out,0,m*n*sizeof(float));
  // A single bounded decoded tile per output column; accumulate across
  // tiles in original index order. Never allocate a dense weight matrix.
  float block[256];
  for(size_t j=0;j<n;j++){
    const uint8_t *row=data+j*rowbytes;
    for(size_t t=0;t<k;){
      size_t width=k-t<256?k-t:256;
      for(size_t u=0;u<width;u+=elements)ggml_decode_block(row+(t+u)/elements*bytes,block+u,format);
      for(size_t i=0;i<m;i++)out[i*n+j]=acc(out[i*n+j],a+i*k+t,block,width);
      t+=width;
    }
  }
}

static napi_value packed_matmul(napi_env env,napi_callback_info info){
  size_t argc=10,m,k,n,format,group,mode,al,dl,sl,ol,total;
  napi_value argv[10];float *a,*out;void *data,*scales;
  if(napi_get_cb_info(env,info,&argc,argv,NULL,NULL)!=napi_ok||argc!=10||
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
  if(format>=GS_GGML_F32)ggml_mm(a,data,out,m,k,n,(int)format,(int)mode,block_elements,block_bytes);
  else if(mode==2)packed_mm_avx512(a,data,scales,out,m,k,n,(int)format,group);
  else if(mode==1)packed_mm_avx2(a,data,scales,out,m,k,n,(int)format,group);
  else packed_mm_scalar(a,data,scales,out,m,k,n,(int)format,group);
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
    {"packedMatmul",NULL,packed_matmul,NULL,NULL,NULL,napi_default,NULL},
    {"capabilities",NULL,capabilities,NULL,NULL,NULL,napi_default,NULL}
  };
  if(napi_define_properties(env,exports,4,props)!=napi_ok)return error(env,"GS failed to register native tensor kernels");
  return exports;
}
