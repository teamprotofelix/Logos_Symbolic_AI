export const normalize = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[?!.,~…⋯。！？、，．～]/g,' ').replace(/\s+/g,' ').trim();
export const compact = s => normalize(s).replace(/\s/g,'');
export const result = (text, rule, trace=[], extra={}) => ({text,rule,trace,...extra});
export const exact = (s, choices) => choices.some(x => compact(s)===compact(x));
