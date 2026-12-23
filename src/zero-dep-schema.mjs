// Zero-dependency runtime schema validator and JSON Schema generator for GS Code.
// Replaces `zod` for core authoring, CLI, and zero-dependency MCP server layers with 0 npm packages.

export class ZeroSchemaError extends Error{
  constructor(issues){
    super("Schema validation failed: "+issues.map(i=>`${i.path.join(".")||"<root>"}: ${i.message}`).join("; "));
    this.name="ZeroSchemaError";
    this.issues=issues;
  }
}

class BaseSchema{
  constructor(kind,meta={}){
    this._kind=kind;
    this._meta=meta;
    this._optional=false;
    this._nullable=false;
    this._hasDefault=false;
    this._defaultValue=undefined;
    this._description=undefined;
    this._refinements=[];
  }
  _clone(){
    const c=Object.create(Object.getPrototypeOf(this));
    Object.assign(c,this,{_meta:{...this._meta},_refinements:[...this._refinements]});
    return c;
  }
  optional(){const c=this._clone();c._optional=true;return c;}
  nullable(){const c=this._clone();c._nullable=true;return c;}
  default(val){const c=this._clone();c._hasDefault=true;c._defaultValue=val;return c;}
  describe(text){const c=this._clone();c._description=text;return c;}
  refine(fn,message="Refinement failed"){const c=this._clone();c._refinements.push({fn,message});return c;}
  superRefine(fn){const c=this._clone();c._refinements.push({superFn:fn});return c;}
  parse(value,path=[]){
    if(value===undefined){
      if(this._hasDefault)return typeof this._defaultValue==="function"?this._defaultValue():structuredClone(this._defaultValue);
      if(this._optional)return undefined;
      throw new ZeroSchemaError([{path,message:"Required value is undefined"}]);
    }
    if(value===null&&this._nullable)return null;
    const out=this._parseInner(value,path);
    for(const r of this._refinements){
      if(r.superFn){
        const issues=[];
        r.superFn(out,{addIssue(issue){issues.push({path:[...path,...(issue?.path||[])],message:issue?.message||"Refinement failed"});}});
        if(issues.length)throw new ZeroSchemaError(issues);
      }else if(!r.fn(out)){
        throw new ZeroSchemaError([{path,message:r.message}]);
      }
    }
    return out;
  }
  safeParse(value){
    try{return {success:true,data:this.parse(value)};}
    catch(error){return {success:false,error};}
  }
  toJsonSchema(){
    let base=this._toJsonSchemaInner();
    if(this._nullable)base={anyOf:[base,{type:"null"}]};
    if(this._description)base.description=this._description;
    return base;
  }
}

class StringSchema extends BaseSchema{
  constructor(){super("string",{min:null,max:null,regex:null,trim:false,startsWith:null,endsWith:null,url:false});}
  min(n){const c=this._clone();c._meta.min=n;return c;}
  max(n){const c=this._clone();c._meta.max=n;return c;}
  length(n){const c=this._clone();c._meta.min=n;c._meta.max=n;return c;}
  regex(re){const c=this._clone();c._meta.regex=re;return c;}
  trim(){const c=this._clone();c._meta.trim=true;return c;}
  startsWith(p){const c=this._clone();c._meta.startsWith=p;return c;}
  endsWith(s){const c=this._clone();c._meta.endsWith=s;return c;}
  url(){const c=this._clone();c._meta.url=true;return c;}
  _parseInner(value,path){
    if(typeof value!=="string")throw new ZeroSchemaError([{path,message:`Expected string, got ${typeof value}`}]);
    const s=this._meta.trim?value.trim():value;
    if(this._meta.min!==null&&s.length<this._meta.min)throw new ZeroSchemaError([{path,message:`String length must be >= ${this._meta.min}`}]);
    if(this._meta.max!==null&&s.length>this._meta.max)throw new ZeroSchemaError([{path,message:`String length must be <= ${this._meta.max}`}]);
    if(this._meta.regex&&!this._meta.regex.test(s))throw new ZeroSchemaError([{path,message:`String does not match ${this._meta.regex}`}]);
    if(this._meta.startsWith!==null&&!s.startsWith(this._meta.startsWith))throw new ZeroSchemaError([{path,message:`String must start with ${this._meta.startsWith}`}]);
    if(this._meta.endsWith!==null&&!s.endsWith(this._meta.endsWith))throw new ZeroSchemaError([{path,message:`String must end with ${this._meta.endsWith}`}]);
    if(this._meta.url){try{new URL(s);}catch{throw new ZeroSchemaError([{path,message:"Invalid URL"}]);}}
    return s;
  }
  _toJsonSchemaInner(){
    const s={type:"string"};
    if(this._meta.min!==null)s.minLength=this._meta.min;
    if(this._meta.max!==null)s.maxLength=this._meta.max;
    if(this._meta.regex)s.pattern=this._meta.regex.source;
    return s;
  }
}

class NumberSchema extends BaseSchema{
  constructor(){super("number",{int:false,finite:false,min:null,max:null});}
  int(){const c=this._clone();c._meta.int=true;return c;}
  finite(){const c=this._clone();c._meta.finite=true;return c;}
  min(n){const c=this._clone();c._meta.min=n;return c;}
  max(n){const c=this._clone();c._meta.max=n;return c;}
  nonnegative(){return this.min(0);}
  positive(){const c=this._clone();c._meta.exclusiveMin=0;return c;}
  _parseInner(value,path){
    if(typeof value!=="number"||Number.isNaN(value))throw new ZeroSchemaError([{path,message:`Expected number, got ${typeof value}`}]);
    if(this._meta.finite&&!Number.isFinite(value))throw new ZeroSchemaError([{path,message:"Expected finite number"}]);
    if(this._meta.int&&!Number.isInteger(value))throw new ZeroSchemaError([{path,message:"Expected integer"}]);
    if(this._meta.min!==null&&value<this._meta.min)throw new ZeroSchemaError([{path,message:`Number must be >= ${this._meta.min}`}]);
    if(this._meta.exclusiveMin!==undefined&&value<=this._meta.exclusiveMin)throw new ZeroSchemaError([{path,message:`Number must be > ${this._meta.exclusiveMin}`}]);
    if(this._meta.max!==null&&value>this._meta.max)throw new ZeroSchemaError([{path,message:`Number must be <= ${this._meta.max}`}]);
    return value;
  }
  _toJsonSchemaInner(){
    const s={type:this._meta.int?"integer":"number"};
    if(this._meta.min!==null)s.minimum=this._meta.min;
    if(this._meta.max!==null)s.maximum=this._meta.max;
    return s;
  }
}

class BooleanSchema extends BaseSchema{
  constructor(){super("boolean");}
  _parseInner(value,path){
    if(typeof value!=="boolean")throw new ZeroSchemaError([{path,message:`Expected boolean, got ${typeof value}`}]);
    return value;
  }
  _toJsonSchemaInner(){return {type:"boolean"};}
}

class EnumSchema extends BaseSchema{
  constructor(values){super("enum",{values:[...values]});}
  _parseInner(value,path){
    if(!this._meta.values.includes(value))throw new ZeroSchemaError([{path,message:`Expected one of ${this._meta.values.join(", ")}`}]);
    return value;
  }
  _toJsonSchemaInner(){return {type:"string",enum:this._meta.values};}
}

class LiteralSchema extends BaseSchema{
  constructor(val){super("literal",{val});}
  _parseInner(value,path){
    if(value!==this._meta.val)throw new ZeroSchemaError([{path,message:`Expected literal ${JSON.stringify(this._meta.val)}`}]);
    return value;
  }
  _toJsonSchemaInner(){return {const:this._meta.val};}
}

class ArraySchema extends BaseSchema{
  constructor(itemSchema){super("array",{itemSchema,min:null,max:null});}
  min(n){const c=this._clone();c._meta.min=n;return c;}
  max(n){const c=this._clone();c._meta.max=n;return c;}
  length(n){const c=this._clone();c._meta.min=n;c._meta.max=n;return c;}
  nonempty(){return this.min(1);}
  _parseInner(value,path){
    if(!Array.isArray(value))throw new ZeroSchemaError([{path,message:"Expected array"}]);
    if(this._meta.min!==null&&value.length<this._meta.min)throw new ZeroSchemaError([{path,message:`Array length must be >= ${this._meta.min}`}]);
    if(this._meta.max!==null&&value.length>this._meta.max)throw new ZeroSchemaError([{path,message:`Array length must be <= ${this._meta.max}`}]);
    return value.map((el,idx)=>this._meta.itemSchema.parse(el,[...path,String(idx)]));
  }
  _toJsonSchemaInner(){
    const s={type:"array",items:this._meta.itemSchema.toJsonSchema()};
    if(this._meta.min!==null)s.minItems=this._meta.min;
    if(this._meta.max!==null)s.maxItems=this._meta.max;
    return s;
  }
}

class ObjectSchema extends BaseSchema{
  constructor(shape,strict=true){super("object",{shape,strict});}
  extend(extraShape){return new ObjectSchema({...this._meta.shape,...extraShape},this._meta.strict);}
  _parseInner(value,path){
    if(!value||typeof value!=="object"||Array.isArray(value))throw new ZeroSchemaError([{path,message:"Expected object"}]);
    const out={};
    const shape=this._meta.shape;
    if(this._meta.strict){
      for(const k of Object.keys(value)){
        if(!Object.hasOwn(shape,k))throw new ZeroSchemaError([{path:[...path,k],message:`Unrecognized key "${k}"`}]);
      }
    }else{
      for(const [k,v] of Object.entries(value)){
        if(!Object.hasOwn(shape,k))out[k]=v;
      }
    }
    for(const [k,schema] of Object.entries(shape)){
      const parsed=schema.parse(value[k],[...path,k]);
      if(parsed!==undefined)out[k]=parsed;
    }
    return out;
  }
  _toJsonSchemaInner(){
    const properties={};
    const required=[];
    for(const [k,schema] of Object.entries(this._meta.shape)){
      properties[k]=schema.toJsonSchema();
      if(!schema._optional&&!schema._hasDefault)required.push(k);
    }
    const s={type:"object",properties,additionalProperties:!this._meta.strict};
    if(required.length)s.required=required;
    return s;
  }
}

class UnionSchema extends BaseSchema{
  constructor(options){super("union",{options:[...options]});}
  _parseInner(value,path){
    const errors=[];
    for(const opt of this._meta.options){
      const r=opt.safeParse(value);
      if(r.success)return r.data;
      errors.push(r.error.message);
    }
    throw new ZeroSchemaError([{path,message:`Value matched no union branch (${errors.join(" | ")})`}]);
  }
  _toJsonSchemaInner(){return {anyOf:this._meta.options.map(o=>o.toJsonSchema())};}
}

class UnknownSchema extends BaseSchema{
  constructor(){super("unknown");}
  _parseInner(v){return v;}
  _toJsonSchemaInner(){return {};}
}


class RecordSchema extends BaseSchema{
  constructor(keySchema,valueSchema){
    super("record",{keySchema:valueSchema?keySchema:null,valueSchema:valueSchema??keySchema});
  }
  _parseInner(value,path){
    if(!value||typeof value!=="object"||Array.isArray(value))throw new ZeroSchemaError([{path,message:"Expected record object"}]);
    const out={};
    for(const [k,v] of Object.entries(value)){
      const pk=this._meta.keySchema?this._meta.keySchema.parse(k,[...path,k]):k;
      out[pk]=this._meta.valueSchema.parse(v,[...path,k]);
    }
    return out;
  }
  _toJsonSchemaInner(){
    return {type:"object",additionalProperties:this._meta.valueSchema.toJsonSchema()};
  }
}

class TupleSchema extends BaseSchema{
  constructor(items){super("tuple",{items:[...items]});}
  _parseInner(value,path){
    if(!Array.isArray(value)||value.length!==this._meta.items.length){
      throw new ZeroSchemaError([{path,message:`Expected tuple of length ${this._meta.items.length}`}]);
    }
    return this._meta.items.map((schema,i)=>schema.parse(value[i],[...path,String(i)]));
  }
  _toJsonSchemaInner(){
    return {type:"array",prefixItems:this._meta.items.map(s=>s.toJsonSchema()),minItems:this._meta.items.length,maxItems:this._meta.items.length};
  }
}

class DiscriminatedUnionSchema extends BaseSchema{
  constructor(discriminator,options){super("discriminatedUnion",{discriminator,options:[...options]});}
  _parseInner(value,path){
    if(!value||typeof value!=="object"||Array.isArray(value)){
      throw new ZeroSchemaError([{path,message:"Expected object for discriminated union"}]);
    }
    const key=this._meta.discriminator;
    const tag=value[key];
    for(const opt of this._meta.options){
      const disc=opt._meta?.shape?.[key];
      if(disc?._meta?.val===tag||(Array.isArray(disc?._meta?.values)&&disc._meta.values.includes(tag))){
        return opt.parse(value,path);
      }
    }
    throw new ZeroSchemaError([{path:[...path,key],message:`Unknown discriminator value ${JSON.stringify(tag)}`}]);
  }
  _toJsonSchemaInner(){return {anyOf:this._meta.options.map(o=>o.toJsonSchema())};}
}

export const z={
  string:()=>new StringSchema(),
  number:()=>new NumberSchema(),
  boolean:()=>new BooleanSchema(),
  json:()=>new UnknownSchema(),
  enum:(vals)=>new EnumSchema(vals),
  literal:(val)=>new LiteralSchema(val),
  array:(item)=>new ArraySchema(item),
  union:(opts)=>new UnionSchema(opts),
  discriminatedUnion:(disc,opts)=>new DiscriminatedUnionSchema(disc,opts),
  record:(k,v)=>new RecordSchema(k,v),
  tuple:(items)=>new TupleSchema(items),
  strictObject:(shape)=>new ObjectSchema(shape,true),
  looseObject:(shape)=>new ObjectSchema(shape,false),
  unknown:()=>new UnknownSchema()
};
