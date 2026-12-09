import {deepFreezeReasoning} from './schema.js';
export const reasoningRuleVersion='1.0.0';
export const reasoningRules=deepFreezeReasoning([
 {id:'is_a.transitive',version:reasoningRuleVersion,premises:['is_a(A,B)','is_a(B,C)'],conclusion:'is_a(A,C)',constraints:['positive','class-class-class','same-context-scope','at-valid','no-self-conclusion']},
 {id:'instance_of.inherit',version:reasoningRuleVersion,premises:['instance_of(X,A)','is_a(A,B)'],conclusion:'instance_of(X,B)',constraints:['positive','individual-class-class','same-context-scope','at-valid']}
]);
export function reasoningValidAt(interval,at){return interval===null||(at!==null&&interval.start<=at&&at<interval.end);}
export function reasoningCombine(left,right){
 if(left.polarity!=='positive'||right.polarity!=='positive'||right.predicateId!=='is_a'||left.typedArguments[1]!==right.typedArguments[0]||left.scope!==right.scope||left.contextId!==right.contextId)return null;
 const predicateId=left.predicateId;if(predicateId!=='is_a'&&predicateId!=='instance_of')return null;
 const [a,b]=left.typedArguments,c=right.typedArguments[1];if(a===c)return null;
 const l=left.validInterval,r=right.validInterval;const validInterval=l===null?r:r===null?l:{start:Math.max(l.start,r.start),end:Math.min(l.end,r.end)};
 if(validInterval!==null&&validInterval.start>=validInterval.end)return null;
 return {ruleId:predicateId==='is_a'?'is_a.transitive':'instance_of.inherit',bindings:predicateId==='is_a'?{A:a,B:b,C:c}:{X:a,A:b,B:c},conclusion:{predicateId,typedArguments:[a,c],polarity:'positive',scope:left.scope,contextId:left.contextId,validInterval}};
}
