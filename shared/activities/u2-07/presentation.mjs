import {view} from './view.mjs';
export const ROUNDS=[{name:'管線示範',lv:1,now:'這是新版共用骨架的佔位關卡。',goal:'確認兩組示範資料可以載入、操作與送出。',
 instruction:()=>'<p>這是純示範，不含真正題目，不記成績。勾選確認後送出，再按「下一組」。</p>',
 tip:'請勾選示範確認。',learn:'已完成兩組記憶體示範，沒有儲存成績。',
 questionKey:i=>({round:i.round,sample:i.sample}),view}];
export const CONFIG={week:9,termWeek:15,title:'u2-07 共用骨架預覽',course:'115-g9',unit:2,rounds:ROUNDS,
 finale:'佔位示範完成；實際四學內容尚未定案。'};
