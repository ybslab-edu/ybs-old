// Canonical extraction: ybs-old a38519a, 115-g9/u2-06/index.html.
import {qView,qEsc} from './view.mjs';
const qRoundNames=['收件截止，先保住原始回覆','顏色只提醒，你決定哪些列留下','送出時間不同，也可能是同一份回覆','哪個職務缺回覆，圖表要有依據'];
const qNow=['收件截止了，你要先保住原始回覆，再找出資料裡的問題。','你拿到原始回覆副本，要判斷哪些資料可以留下。','你拿到已清理的副本，要找出內容完全重複的回覆。','你拿到已清理並去重的副本，要找出指定組別與場次的補招缺口。'];
const qGoals=['選對封存順序、找出完整的備份，再分類四個儲存格。','標記全部資料範圍的空白、排除無效回覆，再確認指定列的全部排除原因。','設定比對欄位並執行去重，再決定同代號但內容不同的回覆如何處理。','篩選指定組別與時段、統計並製圖，再比較需求提出補招初步建議。'];
export const ROUNDS=qRoundNames.map((name,round)=>({name,lv:round<2?1:2,now:qNow[round],goal:qGoals[round],
  instruction:()=>'<span class="tk"><b>現在</b><span>'+qNow[round]+'</span></span><span class="tk"><b>要做到</b><span>'+qGoals[round]+'</span></span>',
  tip:'先查共用資料規格，再核對目前工具設定與表格；你可以復原訂正。',
  steps:i=>'<p>你讀取委託 '+qEsc(i.t)+' 的 '+i.rows.length+' 筆資料。'+(round===3?'本組條件：'+i.group+'，'+i.slot+'場。':'')+qGoals[round]+'</p>',
  learn:round===1?'你已排除無效回覆，剩餘資料仍可能有重複提交，下一關處理重複。':'你依資料與實際工具操作完成核對，可把有依據的整理結果交給小洛。',
  questionKey:i=>({version:i.version,rows:i.rows.map(r=>r.cells),group:i.group,slot:i.slot,demand:i.demand}),
  view:qView
}));

export const CONFIG={week:8,termWeek:14,title:'志工回覆整理所',course:'115-g9',unit:2,progressVersion:'sheet-v2',rounds:ROUNDS,finale:'你完成兩組資料的辨識、清理、去重與分析，能向小洛提出有依據的補招初步建議。'};
