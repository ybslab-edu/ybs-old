import {view} from './view.mjs';
// W1 teaching metadata. W2 imports materials.mjs explicitly and supplies the real renderer.
// Do not replace the running scaffold until W2/W3/W7 integrate its projection and export allowlist.
export const CORE_ROUNDS=[
 {name:'把公告變成可修改、可聆聽的內容',lv:1,
  now:'對照公告、口述逐字稿與固定朗讀片段。',goal:'核對文件修改、語音輸入校正與文字轉語音方向。',
  instruction:()=>'<p>現在換你獨立判斷。每關有兩份不同資料；每份三張卡都要核對，再用自己的答案送出。答錯可查來源後修正，不扣分。</p>',
  tip:'先找指定修改欄、口述差異與朗讀原文；轉換後逐欄核對。',
  hints:['找出指定修改欄、口述差異與朗讀原文。','文件可編輯還不夠，其他欄也要相同；口述成文與文字成聲音的方向相反。','看另一份資料的示範，再回原題自己做。'],
  learn:'文件轉換方便使用，語音辨識仍須校正；固定朗讀內容須與來源文字相符。',questionKey:i=>({round:i.round,id:i.id??i.sample})},
 {name:'把成果交出去，內容留得住嗎？',lv:1,
  now:'核對還原卡、圖像用途與解包清單。',goal:'分開判斷完整還原與大小，依用途選圖並核對 ZIP 內容版本。',
  instruction:()=>'<p>每份都要提交還原與大小、圖像選擇、ZIP 核對三項結果。先看來源再操作；兩份不同資料都答對才通過這一關。</p>',
  tip:'字典也要計量；放大同一觀察區；檔數相同仍需核對版本。',
  hints:['對照原文與還原結果，讀指定圖像用途及應交版本。','含字典總量與逐字完整性分開；透明背景用棋盤底看；解包比內容與版本。','看另一份字典與圖像示範，再回原題自己做。'],
  learn:'無損指完整還原；有損會捨棄細節。PNG 支援無損點陣與透明，選圖仍看用途；ZIP 不會替你更正舊版本。',questionKey:i=>({round:i.round,id:i.id??i.sample})}
];
export const CORE_CONFIG={week:9,termWeek:15,title:'志工成果展：一起把資訊交付好',course:'115-g9',unit:2,rounds:CORE_ROUNDS,
 finale:'課內核心為前兩關。核心 2／2 時，整個四關活動仍是 2／4；延伸關卡留到後測後。'};
export const STUDENT_COPY=Object.freeze({
 entry:'到因材網看兩支影片。邊看邊想：形式變了，哪些內容要保留？',
 videoDone:'我已看完，查看任務',
 group:'先自己預測 → 指給夥伴看 → 比較兩種做法。',
 noGroup:'老師還在核對你的小組，先看本題來源。',
 eNote:'每個人都要問 e 度一次。先寫出你觀察到的現象，再問「為什麼」或「怎樣核對」。不要貼個人檢核題，也不要請它選答案。帶回一句重點，再用影片或來源卡查核。',
 publish:'選出結果，附上來源，用一句話說清楚。發布後，全班都能看見。',
 feedback:'先打開對方引用的來源，指出一項證據，或問一個需要釐清的問題。',
 wrong:'還有地方需要核對，請回到來源看看。',
 offline:'還沒收到判分結果，答案已留在這個頁面，請重試。',
 pending:'這筆結果等老師核對，尚未列為正式通過。',
 posttest:'現在停止討論，關閉教材與 e 度，依老師指示獨立完成後測。還沒做完的活動會如實保留狀態。',
 dataLabel:'第 1／2 份資料',progressLabel:'已答對 1／2 份',
 buttons:['送出檢核','查看提示','下一份資料','查看另一關']
});
// UI metadata only; W4 owns the storage/API field names and authorization.
export const E_NOTE_FIELDS=Object.freeze([
 {key:'question',label:'我問的問題',maxLength:120},
 {key:'summary',label:'e 度重點，用自己的話',maxLength:80},
 {key:'verification',label:'我的查核',options:['同意','要修正','還不確定']},
 {key:'evidence',label:'依據位置',required:true},
 {key:'reason',label:'我的查核理由',maxLength:40}
]);
export const GROUP_COPY_LIMITS=Object.freeze({reason:80,evidenceLocations:2,feedback:80});
export const LESSON_TIMING=Object.freeze({selfStudyMinutes:12,videoSpeed:1.5,
 phases:[{from:0,to:12,label:'自學'},{from:12,to:19,label:'組內互學＋e 度'},{from:19,to:23,label:'展示與回饋'},
  {from:23,to:26,label:'教師導學'},{from:26,to:33,label:'個人全概念檢核'},{from:33,to:45,label:'獨立後測'}],
 individualMode:'12～26 分由老師示例講解、學生逐一個別操作來源卡；26～33 分個人檢核；不分組、不強制 e 度。'});
// Existing isolated preview only. These exports are removed/replaced by the W2/W7 integration.
export const ROUNDS=[{name:'管線示範',lv:1,now:'這是新版共用骨架的佔位關卡。',goal:'確認兩組示範資料可以載入、操作與送出。',
 instruction:()=>'<p>這是純示範，不含真正題目，不記成績。勾選確認後送出，再按「下一組」。</p>',
 tip:'請勾選示範確認。',learn:'已完成兩組記憶體示範，沒有儲存成績。',
 questionKey:i=>({round:i.round,sample:i.sample}),view}];
export const CONFIG={week:9,termWeek:15,title:'u2-07 共用骨架預覽',course:'115-g9',unit:2,rounds:ROUNDS,
 finale:'佔位示範完成；W1 教材待 W2／W3／W7 完成正式整合。'};
