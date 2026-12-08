export const themeModes=['light','dark','system'];
export function resolveTheme(mode,systemDark){return mode==='light'||mode==='dark'?mode:systemDark?'dark':'light';}
export function initTheme(select,root,read,save,media){let mode=read('theme','system');if(!themeModes.includes(mode))mode='system';
 const apply=()=>{root.dataset.theme=resolveTheme(mode,media.matches);root.dataset.themeMode=mode;select.value=mode;};
 select.addEventListener('change',()=>{if(!themeModes.includes(select.value))return;mode=select.value;save('theme',mode);apply();});
 if(media.addEventListener)media.addEventListener('change',()=>{if(mode==='system')apply();});else if(media.addListener)media.addListener(()=>{if(mode==='system')apply();});apply();}
