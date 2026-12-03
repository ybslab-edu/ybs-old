// Public teaching sources, never a personal answer key. URLs resolve relative to this module.
export const MATERIAL_SCHEMA = 'u207-materials-v1';
export const materialURL = path => new URL(path, import.meta.url).href;
export const VIDEO_SOURCES = Object.freeze({
 conversion: {node:'2-19',title:'資料轉換',sections:['定義','文件轉換目的','實作 1','語音↔文字','實作 2','實作 3','回顧']},
 compression: {node:'2-20',title:'資料壓縮',sections:['方式一','方式二','非破壞性','破壞性','實作 1','實作 2','回顧']}
});
export const LEARNING_NOTES = Object.freeze({
 simulation:'文件轉換、語音辨識與 ZIP 是流程模擬。請比較來源與處理結果；不用登入外部工具或開啟麥克風。',
 conversion:'轉換改變資料的表現形式，方便編輯、儲存、傳輸或使用；轉完仍需核對內容。PDF 並非全部不能編輯，這裡模擬轉成可編輯稿的流程。',
 speech:'口述成文可用影片 Google 文件的「工具→語音輸入」，辨識草稿仍須核對。文字成為聲音是相反方向；影片另示範酷英語音合成工具。',
 audio:'播放的是預先產生的固定英文朗讀，附英文原文及中文對照。改動文字不會重新合成音檔；不播放也能用原文判斷來源與輸出方向。',
 lossless:'無損以內容能否逐字完整還原為判準，與檔案縮小多少分開核對。解開後內容完整，不表示壓縮檔與原檔大小必須相同。',
 dictionary:'本模型每個字元或符號算 1 單位，無空白、無換行；字典的代號、等號及詞語都計入。這不是實際中文字元的位元組數，也不是 ZIP 的實際演算法。',
 image:'PNG 支援無損點陣圖與透明背景；JPEG 會捨棄部分細節，可能適合遠觀海報。PNG 不是唯一無損格式，JPEG 也不是永遠不適合。',
 zip:'ZIP 可打包多檔並無損還原。檔數相同不能證明內容相同，仍需核對版本與指定欄位；ZIP 也不保證每次都更小。'
});
const image = (id,set,variants,transparent=false) => ({id,type:'image-comparison',set,
 variants:variants.map(suffix=>`materials/${set}${suffix}`),width:480,height:320,
 focus:{x:318,y:209,width:145,height:97},checkerboard:transparent,
 observation:'各版本同尺寸、同觀察區；先看全圖，再以相同倍率放大右下的小字、細線與角色邊緣。大小讀 material manifest 的實際 bytes。'});
export const DICTIONARY_MODEL = '這是簡化的計量模型；代號、等號與每個中文字都各算 1 單位。總量＝字典＋代號串，單位不是實際位元組。';
export const GROUP_MATERIALS = Object.freeze({
 T1:{topicId:'T1',title:'文件轉換',product:'一張入口公告更新前後對照',
  video:{node:'2-19',sections:['定義','文件轉換目的','實作 1']},
  task:'入口志工名額改為 18；時間與地點須與原公告一致，轉換造成的差異要先校正。模擬轉成可編輯稿再更新，逐欄核對；比較只改檔名的做法。',
  sources:[{id:'G-T1-original',type:'document',format:'PDF 模擬頁',fields:{title:'次元交會入口志工公告',capacity:12,time:'09:20',place:'東側入口'}},
   {id:'G-T1-draft',type:'document',format:'轉換草稿',fields:{title:'次元交會入口志工公告',capacity:12,time:'09:20',place:'西側入口'}}],
  actions:['檢視原公告','模擬轉成可編輯稿','修改指定欄並校正轉換差異','比較僅改副檔名'],
  resultFields:['修改後公告','未改欄核對','選擇與理由'],eQuestion:'轉換後有一欄不同，為什麼不能只改完名額就交付？我要怎樣核對？'},
 T2:{topicId:'T2',title:'語音轉文字',product:'一張舞台口述校正卡',
  video:{node:'2-19',sections:['語音↔文字','實作 2']},
  task:'把舞台工作人員的口述整理成可閱讀公告。先選口述成文流程，再比對逐字稿，指出並修正辨識差異。',
  sources:[{id:'G-T2-transcript',type:'transcript',text:'舞台開始前，請到南邊服務台領取手環。'},
   {id:'G-T2-draft',type:'recognition-draft',text:'舞台開始前，請到北邊服務台領取手環。'},
   {id:'G-T2-tool',type:'tool',text:'影片的 Google 文件操作：工具→語音輸入；本頁以逐字稿模擬口述來源，沒有實際收音。'}],
  actions:['對照口述逐字稿','選語音輸入流程','標出差異','校正並保留未改部分'],
  resultFields:['轉換流程','校正前後','依據位置'],eQuestion:'辨識草稿把一個方向聽錯了，除了看字順不順，還能怎樣核對？'},
 T3:{topicId:'T3',title:'文字轉語音',product:'一張交通指引朗讀對照卡',
  video:{node:'2-19',sections:['實作 3','回顧']},
  task:'要讓訪客聽到東側入口的指引。比較兩個固定朗讀片段，選擇與原文相符的片段，說明來源與輸出形式。',
  sources:[{id:'G-T3-text',type:'text',text:'Please use the east gate.',translation:'請走東側入口。'},
   {id:'G-T3-audio',type:'fixed-audio',clips:['g-east','g-west'],manifest:'materials/manifest.json'},
   {id:'G-T3-tool',type:'tool',text:'影片示範酷英語音合成工具。這裡播放事先製作的英文朗讀；修改文字後，音檔不會跟著改變。'}],
  actions:['讀原文與中文對照','播放固定片段或讀替代原文','比較內容','指出文字到聲音的方向'],
  resultFields:['固定片段','來源與輸出','適合用途'],eQuestion:'這張文字卡變成聲音後，為什麼還要對照原文？我可以核對哪個細節？'},
 T4:{topicId:'T4',title:'無損還原',product:'一張高重複職務的還原與計量卡',
  video:{node:'2-20',sections:['方式一','非破壞性']},
  task:'用字典還原職務內容，逐字對照；計入字典後比較總量，分別說明「還原完整」與「是否較小」。',
  sources:[{id:'G-T4-original',type:'text',text:'入口引導入口引導入口引導入口引導入口引導入口引導'},
   {id:'G-T4-dictionary',type:'dictionary',dictionary:'A=入口引導',body:'AAAAAA',unit:DICTIONARY_MODEL}],
  actions:['展開代號','逐字核對','計算原文','計算字典＋代號串'],resultFields:['還原文字','原文與總量','完整性與大小分開解釋'],
  eQuestion:'這份資料能完全還原，含字典後也一定比較小嗎？我要比較哪兩個量？'},
 T5:{topicId:'T5',title:'圖像選擇',product:'一張依用途選圖的證據卡',
  video:{node:'2-20',sections:['方式二','非破壞性','破壞性','實作 1']},
  task:'依老師配置的用途比較真實圖檔，記下指定觀察區的一處差異與實際檔案大小。不要只看副檔名或只選最小。',
  sources:[image('G-T5-six-image','g-icon',['.png','-j82.jpg','-j14.jpg'],true),
   image('G-T5-poster','g-poster',['.png','-j82.jpg','-j14.jpg'])],
  byGroupCount:{6:{sourceIds:['G-T5-six-image'],use:'入口貼圖需要透明背景、小字與細線，選一版並說明另一版為何不合需求。'},
   7:{sourceIds:['G-T5-poster'],use:'遠觀海報可接受些微失真，比較兩個 JPEG 的細節與大小；對照 PNG，解釋哪些細節無法從 JPEG 完整還原。'},
   8:{sourceIds:['G-T5-poster'],use:'遠觀海報可接受些微失真，比較兩個 JPEG 的細節與大小；對照 PNG，解釋哪些細節無法從 JPEG 完整還原。'}},
  actions:['同尺寸比較','相同區域放大','讀實際大小','依用途選圖'],resultFields:['選檔','具體差異','用途與取捨'],
  eQuestion:'兩版的小字與邊緣不同，選檔前還要確認什麼用途限制？'},
 T6:{topicId:'T6',title:'打包與解包',product:'一張三檔交付清單與更換證據',
  video:{node:'2-20',sections:['實作 2','回顧']},
  task:'模擬打包／解包後有三檔，仍要逐檔核對。指出應更換的檔案與內容差異，解釋 ZIP 無損不會自動把舊稿變新稿。',
  sources:[{id:'G-T6-required',type:'file-list',files:[{name:'公告.pdf',version:'v3',text:'集合 15:30'},{name:'圖示.png',version:'v2',text:'東門角色圖示'},{name:'說明.txt',version:'v1',text:'請依組別集合'}]},
   {id:'G-T6-unpacked',type:'file-list',archive:'成果.zip（模擬）',files:[{name:'公告.pdf',version:'v2',text:'集合 15:00'},{name:'圖示.png',version:'v2',text:'東門角色圖示'},{name:'說明.txt',version:'v1',text:'請依組別集合'}]}],
  actions:['模擬打包','展開清單','逐檔對照版本與內容','選出更換檔'],resultFields:['更換檔','差異位置','完整還原與交付正確的關係'],
  eQuestion:'解包後也是三個檔案，為什麼仍可能交錯內容？可以怎麼查？'},
 T7:{topicId:'T7',title:'圖檔特性',product:'一張透明角色圖示選檔說明',
  video:{node:'2-20',sections:['非破壞性','破壞性']},
  task:'七／八組時獨立負責透明角色圖示。讓角色貼在深淺不同背景上，比較透明背景、邊緣與細線，說明這些版本在透明背景與壓縮失真上的差異。',
  sources:[image('G-T7-image','g-icon',['.png','-j82.jpg','-j14.jpg'],true)],
  actions:['切換棋盤／深／淺底','同區放大','比較透明與白底','選符合用途的圖檔'],
  resultFields:['選檔','透明與細線證據','無損點陣圖說明'],eQuestion:'角色周圍出現白色矩形，與壓縮細節的變化是一樣的問題嗎？怎樣分別核對？'},
 T8:{topicId:'T8',title:'字典開銷反例',product:'一張可還原卻更大的計量反例',
  video:{node:'2-20',sections:['方式一','回顧']},
  task:'這個職務只出現一次。含字典計算完整總量，再與 T4 比較；不能把「沒變小」當成「不能還原」。',
  sources:[{id:'G-T8-original',type:'text',text:'舞台支援'},
   {id:'G-T8-dictionary',type:'dictionary',dictionary:'B=舞台支援',body:'B',unit:DICTIONARY_MODEL}],
  actions:['展開代號','逐字核對','計入字典比較總量','與高重複案例比較'],
  resultFields:['還原文字','含字典總量','反例解釋'],eQuestion:'只出現一次的詞也能完整還原，為什麼加字典後反而更大？'}
});
export const TOPIC_IDS = Object.freeze(Object.keys(GROUP_MATERIALS));
const sourceLabel = s => s.format ?? ({transcript:'口述逐字稿','recognition-draft':'辨識草稿',tool:'影片操作',
 'fixed-audio':'固定朗讀',text:'原始文字',dictionary:'字典與代號串'})[s.type] ??
 (s.type==='file-list'?(s.archive?'解包清單':'應交清單'):s.set?.includes('poster')?'海報同區比較':'透明圖示同區比較');
export const SOURCE_LOCATIONS = Object.freeze(Object.values(GROUP_MATERIALS).flatMap(t=>t.sources.map(s=>({id:s.id,topicId:t.topicId,label:t.title+'／'+sourceLabel(s)}))));
// Teacher assigns membership elsewhere. This function specifies topics and feedback responsibility only.
export function groupPlan(count){
 if(![6,7,8].includes(count))throw Error('u207_group_count');
 return TOPIC_IDS.slice(0,count).map((topicId,i)=>({groupNumber:i+1,topicId,reviewGroupNumber:(i+1)%count+1,
  sourceIds:GROUP_MATERIALS[topicId].byGroupCount?.[count].sourceIds??GROUP_MATERIALS[topicId].sources.map(s=>s.id)}));
}
export const INDIVIDUAL_SOURCE_ORDER = Object.freeze(['T1','T2','T3','T4','T5','T6','T7','T8']);
// Six concept sections in individual mode; PNG and low repetition are included, not extra gates.
export const INDIVIDUAL_SOURCE_SECTIONS = Object.freeze([
 {title:'文件轉換',topics:['T1']},{title:'語音轉文字',topics:['T2']},{title:'文字轉語音',topics:['T3']},
 {title:'還原與大小',topics:['T4','T8']},{title:'圖像用途與 PNG',topics:['T5','T7']},{title:'打包與解包',topics:['T6']}
]);
// A distinct worked example for hint level 3; never substitute a current personal dataset here.
export const HINT_EXAMPLES = Object.freeze({
 conversion:{id:'H-conversion',before:{capacity:5,time:'08:10'},request:'名額加 2，時間不變',after:{capacity:7,time:'08:10'},
  explanation:'先轉成可編輯稿，5 加 2 得 7；另一欄仍逐欄核對。口述變文字與文字變聲音的方向相反。'},
 compression:{id:'H-compression',original:'引導引導引導引導',dictionary:'E=引導',body:'EEEE',restored:'引導引導引導引導',
  explanation:'原文 8 單位，字典 4 加代號串 4 共 8；可完整還原但這次沒有縮小。圖示看透明與細線；ZIP 核對內容版本。',
  image:image('H-image','h-icon',['.png','-j14.jpg'],true)}
});
