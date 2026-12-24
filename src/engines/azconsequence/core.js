// Vendored from the AZConsequence engineering seed (src/core.mjs, AZC-1.0-draft, Aziel Eliab). Arithmetic unchanged for fixture parity.
// Strict unknown-field / duplicate-key / prototype-pollution checks live in ./strict.js and run before this kernel.
// AZConsequence bounded reference only. No I/O, providers, real-world causal verdicts or Runtime receipts.
const MAX_H=32, MAX_G=256;
const ID=/^[a-z][a-z0-9_-]{0,63}$/;
const fail=(s)=>{throw new TypeError(s)};
const prob=(x)=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1;
const validId=(x)=>typeof x==="string"&&ID.test(x)&&!["constructor","prototype","__proto__"].includes(x);
const near=(a,b)=>Math.abs(a-b)<1e-10;
export function validate(input){
 if(!input||input.schema_version!=="azc.scenarios.v1"||!validId(input.case_id))fail("schema/case_id");
 if(typeof input.observation!=="string"||!input.observation.trim()||input.observation.length>4096)fail("observation");
 if(input.partition_asserted!==true||input.conditional_independence_asserted!==true)fail("exclusive exhaustive partition and conditional independence must be asserted");
 if(!Array.isArray(input.hypotheses)||input.hypotheses.length<2||input.hypotheses.length>MAX_H)fail("hypotheses bounds");
 const ids=new Set();
 let other=0, sum=0;
 for(const h of input.hypotheses){if(!h||!validId(h.id)||ids.has(h.id)||!prob(h.prior)||!(h.prior>0))fail("invalid hypothesis");if(typeof h.other!=="boolean")fail("other flag");if(h.other)other++;ids.add(h.id);sum+=h.prior;}
 if(other!==1||!near(sum,1))fail("one other; normalized positive priors required");
 if(!Array.isArray(input.evidence_groups)||input.evidence_groups.length>MAX_G)fail("groups bounds");
 const all=new Set(), groups=new Map(), missing=[];
 for(const g of input.evidence_groups){
  if(!g||!validId(g.id)||all.has(g.id)||!validId(g.lineage_id))fail("bad evidence IDs");all.add(g.id);
  if(g.availability==="unavailable"){if(g.likelihoods!==undefined)fail("missing observation with likelihood");missing.push(g.id);continue;}
  if(g.availability!=="observed")fail("availability");
  if(!g.likelihoods||Object.keys(g.likelihoods).length!==ids.size||[...ids].some(k=>!Object.hasOwn(g.likelihoods,k)||!prob(g.likelihoods[k])))fail("likelihood matrix");
  const old=groups.get(g.lineage_id);
  if(old){if([...ids].some(k=>old.likelihoods[k]!==g.likelihoods[k]))fail("conflicting same-lineage observations require joint model/review");old.duplicates.push(g.id);}
  else groups.set(g.lineage_id,{...g,duplicates:[]});
 }
 const grid=input.sensitivity_grid??[0,.25,.5];
 if(!Array.isArray(grid)||grid.length===0||grid.length>21||grid.some(x=>!prob(x)))fail("sensitivity grid");
 return {groups:[...groups.values()],missing,grid};
}
function posterior(hs,groups,alpha){
 const n=hs.length;
 const logs=hs.map(h=>Math.log((1-alpha)*h.prior+alpha/n)+groups.reduce((v,g)=>v+Math.log(g.likelihoods[h.id]),0));
 const m=Math.max(...logs);
 if(m===-Infinity)return null;
 let ws=logs.map(v=>Math.exp(v-m)),z=ws.reduce((a,b)=>a+b,0);
 return hs.map((h,i)=>({id:h.id,p:ws[i]/z}));
}
const top=(p)=>{const m=Math.max(...p.map(x=>x.p));return p.filter(x=>near(x.p,m)).map(x=>x.id).sort().join(",");};
export function scoreScenarios(input){
 const {groups,missing,grid}=validate(input);
 const hs=input.hypotheses;
 const base=posterior(hs,groups,0);
 const common={case_id:input.case_id,schema_version:"azc.result.v1",engine_version:"0.1.0",confidence_kind:"MODEL_CONDITIONAL_UNCALIBRATED",causal_conclusion:"ABSTAINED",families_used:groups.map(g=>g.lineage_id),duplicates_ignored:groups.flatMap(g=>g.duplicates),unavailable:missing,assumptions:["exclusive exhaustive proposed partition including other","conditional independence asserted between families, not independently verified","likelihoods provided by caller, not verified or estimated","no intervention or causal identification performed"]};
 if(!base)return {...common,status:"MODEL_MISMATCH",posterior:null,reason:"all scenarios assigned zero likelihood"};
 const sensitivity=[...new Set([0,...grid])].sort((a,b)=>a-b).map(alpha=>({alpha,posterior:posterior(hs,groups,alpha)}));
 return {...common,status:groups.length?"SCORED_MODEL_ONLY":"PRIOR_ONLY",posterior:base,rank_unstable:sensitivity.some(s=>top(s.posterior)!==top(base)),sensitivity_grid:sensitivity,grid_ranges:base.map(h=>({id:h.id,min:Math.min(...sensitivity.map(s=>s.posterior.find(x=>x.id===h.id).p)),max:Math.max(...sensitivity.map(s=>s.posterior.find(x=>x.id===h.id).p))})),notes:["grid bounds not global guarantees","unavailable observations contribute no likelihood","no evidence authenticity or lineage validation performed"]};
}
export function possibleLag(a,b,lag){
 if([a,b,lag].some(r=>!Array.isArray(r)||r.length!==2||r.some(x=>!Number.isFinite(x))||r[0]>r[1]))fail("invalid interval");
 if(lag[0]<0)fail("lag must be nonnegative");
 return Math.max(b[0]-a[1],lag[0])<=Math.min(b[1]-a[0],lag[1]);
}
export function noDetectionPoisson(integratedIntensity){
 if(!Number.isFinite(integratedIntensity)||integratedIntensity<0)fail("invalid integrated intensity");
 return Math.exp(-integratedIntensity);
}
