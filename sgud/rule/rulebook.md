# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

本檔 2026-12-04 新建;2026-12-28 改 R-OPT-01、R-NUM-01、R-MIME-01、R-FMT-01,新增 R-IO-01、R-DOC-01;2026-12-30 改 R-OPT-01、R-FMT-01、R-IO-01、R-DOC-01,新增 R-GEOM-01;2027-01-01 新增 R-IO-02.

## 定位

本套件為以 sharp 為核心之圖片處理封裝(`src/WImageProc.mjs`:`proc`、`convert`、`resize`、`crop`、`base64`),五個入口皆轉呼叫 `src/proc.mjs` 之內部函數 `procCore`.影像之編解碼與各格式之編碼選項歸 sharp,原子寫檔歸 wsemi,本套件只組合其呼叫、讀寫檔與組 data URL.

## R-OPT-01 opt 之讀取與轉傳

- 依據: 跨套件規格〈輸入參數之檢測機制〉K2、K3、K4、V4、V5、V8、V10、§11(K3 例外).
- 規則:
  1. **opt 須為一般物件或未給**(`undefined`、`null`):非一般物件或不可讀者,五個入口皆 reject `invalid opt: must be a readable object`,先於存取輸入檔.判定用讀取器之 `assertOpt()`(`getOptReader(…).assertOpt()`,只在 `procCore` 建立讀取器時一處),不自寫.
  2. **五個入口共用 `procCore(fpInp, fpOut, opt, fix)`,`opt` 原樣交給同一個讀取器**,不得先展開或複製(展開會提早觸發存取器、丟掉不可列舉之自有鍵,並使回呼中之改寫失效).入口不採用使用端之某鍵者,以 `fix`(`{ 鍵: 定值 }`)指定:所列之鍵採定值,完全不讀 `opt` 之同名鍵(無效值不拒絕,存取器不觸發).`fix` 只由入口以程式常數給予,公開入口不得有可傳入它之參數;判定只看 `fix` 之自有屬性.
     - `convert`、`resize`:裁切四鍵為 `null`,`returnBase64` 為 `false`;`base64`:裁切四鍵為 `null`,`returnBase64` 為 `true`;`crop`:裁切四鍵為位置參數,`returnBase64` 為 `false`;各入口另固定之回呼鍵見該檔.
  3. 本套件自用之鍵一律經 wsemi `getOptReader` 讀,不用 `lodash get(opt, …)`;只讀自有屬性(含不可列舉者).數值鍵用 `rd.num`、`rd.strictNum`.
  4. **裁切四鍵決定輸出內容,屬 K3 例外**:以 `rd.strictNum` 讀,給了而非有效數字即 reject `invalid opt.<鍵>: must be a valid number`,先於讀檔與回呼;`null`、`undefined` 為未給.**四鍵須全給或全不給**(V10 跨鍵依賴):給了任一鍵而未齊,reject `invalid opt.<第一個未給之鍵>: must be a valid number when any crop option is given`(`0` 為已給).值域不在本層檢查(由 sharp 拒絕).
  5. 其餘鍵非預期者視為未給取預設:回呼為函數;`density` 以 `rd.num` 讀、`cint` 轉整數(四捨五入不可拿掉:小數密度會改變輸出尺寸),預設 96,值域由 sharp 檢;`returnBase64` 為布林.
  6. `background` 只在實際輸出為 jpeg 時套用(見 R-FMT-01),只讀不檢:`undefined`、`null` 或讀取拋錯為未給,取 `'#fff'`,其餘原樣交給 sharp.
  7. **編碼選項**:`kpFormat` 所列格式(png、jpg、jpeg、webp、avif、heif、gif、tiff)以 `getOptEnc(<套件預設>)` 將使用端所給者併在套件預設之後轉傳 sharp,由 sharp 檢測(V8).轉傳者為 `opt` 之自有可列舉鍵(`rd.rest`;不可列舉者刻意不讀,README 載明),去掉 `KEYS_OWN`(本套件自用之鍵)並去掉值為 `undefined`、`null` 者(未給不得蓋掉套件預設);某鍵讀取拋錯即 reject `invalid opt.<鍵>: must be a readable value`.`tif`、`jpe` 等未列之副檔名走 `toFormat`,不轉傳編碼選項.新增自用之鍵時須同時列入 `KEYS_OWN`,並先確認 sharp 無同名之編碼選項.
  8. **轉交 sharp 之選項物件不得有原型**:sharp 直接取值(`options.quality`),一般物件會讀到 `Object.prototype` 上之同名鍵.凡 sharp 會讀「本套件沒有給之鍵」之站點,一律以 `toOwn(…)` 建立;列舉使用端之鍵不用會走原型鏈之函數(`pickBy`、`for…in`).
     - 已套:建構(`newImg`)、`resize` 三處、`getOptEnc`(八個格式).`avif` 不呼叫 sharp 之 `avif()`:它先把選項複製成一般物件再交給 `heif()`,無原型即失效;改為直接呼叫 `heif()` 並定 `compression: 'av1'`(與 `avif()` 內部相同,輸出位元組不變).sharp 升版時須重查有無其他編碼函數改為先複製選項.
     - 刻意不套:`extract`(四鍵全給)、`flatten`(只讀 `background`,已給)、`toBuffer`(只讀 `resolveWithObject`,已給);不帶選項之 `toFormat`、讀輸出格式之 `sharp(bufOut)`.
  9. **讀取時點**:`background` 與編碼選項於編碼時才讀,有回呼者即在回呼完成之後(回呼中改寫 `opt` 者生效);無回呼者須於呼叫當下(回傳 Promise 之前)讀完全部選項,故 `procCore` 於無回呼之路徑上、編碼之前不得有 `await`.
- 盤點指令(於 repo 根,`git grep --untracked -nE '<樣式>' -- src`):
  - `assertOpt\(`:1 處(`proc.mjs` 之 `procCore`);`isPlainObj`:0 處.
  - `procCore\(`:5 處(`proc`、`convert`、`resize`、`crop`、`base64` 各一).
  - `\.\.\.opt\b|get\(opt|isnum|pickBy`:0 處.
  - `getOptEnc\(\{`:7 處(jpg 與 jpeg 共用 `toJpeg`).
  - `toOwn\(`:6 處(建構、`resize` 三處、`getOptEnc`、`avif`);`img\.avif\(`:0 處.
  - `Object\.hasOwn`:2 處(`fix` 與 `kpFormat` 之查鍵);不得以 `in` 或直接取值判有無.
- 站點判準: 新增入口須以 `procCore` 實作、不採用之鍵寫入 `fix`,並補 `test/unit-entry.test.mjs` 之五入口對照.
- 已知限制(刻意):
  - `convert`、`resize`、`base64` 不採用使用端之裁切鍵,`crop` 以位置參數為準(使用端之裁切鍵不裁切亦不拒絕).
  - `Object.prototype` 上之 `page`、`pages`、`join`、`pdfBackground`(讀輸出格式時另有 `density`)仍可能使呼叫失敗:由 sharp 讀取其內部物件時發生,不給任何選項亦同,不在本套件處理.
  - 有回呼者於呼叫未完成期間改寫同一個 `opt`,會影響該次呼叫;同時進行多次呼叫者每次各給一個物件.
- 測試: `test/unit-opt.test.mjs`、`test/unit-entry.test.mjs`、`test/unit-input.test.mjs`、`test/unit-default.test.mjs`(各格式未給編碼選項時之預設;改預設者先改此檔之期望值).

## R-GEOM-01 處理之圖與其尺寸

- 規則:
  1. **取 metadata 與實際處理共用同一個建構** `newImg()`(`density` 與 `autoOrient: true`),`procCore` 內不得另以 `sharp(bufIn, …)` 建構:兩者參數不同時,回呼所得之尺寸即與實際處理之圖不符(向量圖之尺寸依 `density` 而變;點陣圖不受影響).
  2. **EXIF 方向**:處理前先轉正,裁切座標與回呼皆以轉正後之圖計,輸出不帶方向資訊;沒有方向資訊者輸出位元組不變.sharp 之 `metadata()` 縱給 `autoOrient: true`,`width`、`height` 仍為轉正前者,轉正後者在 `autoOrient` 欄;故交回呼者以 `autoOrient` 欄取代之,`orientation` 有值者改為 1(已依 `orientation` 自行換算寬高之回呼因而仍正確).
  3. **先縮小後裁切**:`proc` 同給縮小回呼與裁切四鍵者,裁切座標以縮小後之圖計(刻意;README、JSDoc 載明,先裁切者分兩次呼叫).
- 盤點指令: `git grep --untracked -nE 'sharp\(buf|newImg\(\)' -- src`:`sharp(bufIn` 一處(`newImg` 之定義),`newImg()` 兩處(metadata、處理),`sharp(bufOut)` 一處(讀輸出之編碼).
- 測試: `test/unit-density.test.mjs`、`test/unit-orient.test.mjs`(八種方向以 EXIF 規格算出之像素為準)、`test/unit-opt.test.mjs`(縮小與裁切之次序).

## R-NUM-01 像素值之檢測(單一擁有者:`src/toPx.mjs`)

- 規則:
  1. 像素值先判型別、再以 `cint` 四捨五入、再判值域(上限 100000000),訊息不帶值;檢測之值即傳給 sharp 之值.
  2. `funGetWidth`、`funGetHeight`、`funGetSize` 之回值: `isenum(v, { gt: 0 })`,否則 `invalid <名稱>: must be a positive number`;四捨五入後須在 1~100000000,否則 `invalid <名稱>: must be a number that rounds to an integer from 1 to 100000000`.名稱為 `ret for funGetWidth`、`ret for funGetHeight`、`ret.width for funGetSize`、`ret.height for funGetSize`.
  3. `crop` 之四個位置參數為必須參數: `isenum`,否則 `invalid <名稱>: must be a valid number`;四捨五入後 `left`、`top` 在 0~100000000,`width`、`height` 在 1~100000000(寬高 0 於 libvips 無法產出),否則值域訊息;先於讀寫檔.
- 盤點指令: `git grep --untracked -nE 'toPx(Ret)?\(|cint\(' -- src`:`toPxRet` 四處(`proc.mjs` 之回呼),`toPx` 於 `crop.mjs` 四處、`proc.mjs` 一處(`toPxRet` 之定義),`cint` 於 `toPx.mjs` 一處、`proc.mjs` 五處(`density` 與裁切四鍵).
- 站點全集: 回呼四處、位置參數四處;`proc` 之裁切鍵與 `density` 刻意不套值域(見 R-OPT-01).
- 已知限制: `funGetWidth` 與 `funGetHeight` 同給時只用寬度(以 `funGetSize` 同時指定);超出影像範圍之裁切由 sharp(libvips)拒絕.
- 測試: `test/unit-range.test.mjs`、`test/unit-opt.test.mjs`.

## R-MIME-01 data URL 之 MIME(對照表之單一擁有者:`src/ext2mime.mjs`)

- 規則:
  1. MIME 依**實際輸出之格式**(sharp `toBuffer({ resolveWithObject: true })` 之 `info.format`),不依輸出副檔名:編碼選項 `force: false` 時 sharp 保留輸入格式,兩者可能不同.
  2. sharp 對 AVIF 與 HEIF 皆回報 `heif`,故為 `heif` 時再讀輸出內容之 `compression`,為 `av1` 者標 `image/avif`.
  3. 格式轉 MIME 一律取 wsemi `getFileType(<格式>).acp`,不自寫對照表;查無(含 `getFileType` 對 `''` 回全表、對未收錄回 `null`)落 `application/octet-stream`.
- 站點全集: `src/buf2b64.mjs` 為 `ext2mime` 之唯一使用者,`src/proc.mjs` 為 `buf2b64` 之唯一使用者.
- 測試: `test/unit-ext2mime.test.mjs`(含解碼後內容之檔頭與宣告之 MIME 一致)、`test/unit-format.test.mjs`(heif、`force: false`).

## R-FMT-01 輸出格式

- 規則:
  1. 不支援之格式不另立本套件訊息,由 sharp 拒絕(`bmp`:sharp 無 BMP 輸出;`heic`:HEVC,預建 libvips 無法編碼;副檔名恰為物件原型上之名稱者如 `constructor` 亦同,`kpFormat` 只查自有屬性).
  2. `heif`: sharp 之 `compression` 為必要選項,未給取 `'av1'`(預建 libvips 只能編出 AV1;內容之 ftyp 為 `avif`),使用端給值照轉傳.
  3. 寫檔時實際格式與副檔名不同者(`force: false`)照樣寫出,不拒絕亦不改檔名;README〈用法〉載明.
  4. **只在實際輸出為 jpeg 時壓平底色**:jpg、jpeg 共用 `toJpeg`,編碼選項之 `force` 恰為 `false`(sharp 之判定)者不呼叫 `flatten`.此時實際輸出為 jpeg 者其輸入即 jpeg(沒有透明通道),故不需再判輸入格式.
- 測試: `test/unit-format.test.mjs`.

## R-IO-01 輸入檔與寫檔

- 依據: 跨套件規格〈輸入參數之檢測機制〉V19、V20.
- 規則:
  1. **輸入檔**: `fpInp` 須為既有檔案,以 wsemi `fsIsFile(fpInp, { followLink: true })` 判定:指向檔案之連結視為檔案;懸空之連結、指向資料夾者、資料夾、不存在者、非有效字串皆 reject `invalid fpInp: must be an existing file`.訊息為固定詞彙,不帶輸入值.判定後讀取失敗者(單一落點 `src/readInp.mjs`)reject `failed to read fpInp: operation failed (code <代碼>)`(取自 wsemi `getDiagBriefErr` 之 `format: 'error'`),系統錯誤碼於 `err.code`,原錯誤於不可列舉之 `err.cause`(其訊息含路徑).
  2. **寫檔**(單一落點 `src/writeOut.mjs`): 以 wsemi `fsWriteBufferAtomic` 先完整寫入同資料夾之暫存檔再取代 `fpOut`,`createParent: false`;失敗時依其回傳之 `error` reject,原檔不變且不留暫存檔.`src/` 不得直接覆寫目標.輸入與輸出為同一檔者可用(輸入已整份讀入).
  3. 寫檔失敗之訊息為固定詞彙、不帶路徑,參數名為 `fpOut`:`invalid fpOut: …` 或 `failed to write fpOut: …`;系統錯誤碼保留於 `err.code`(由字面判定而拒絕者沒有 `code`).暫存檔清除不了者另有 `err.numLeftover`(個數,不帶路徑),沒有殘留者無此鍵.各情形之訊息與代碼列於 README〈用法〉之表,改動時兩邊同改.
  4. `fpOut` 本身為連結者,寫入其所指之檔(含目標尚不存在者)而連結保留:用 `fsWriteBufferAtomic` 之 `followLink: true`,不自行解出位置.連結之目標解不出者由其拒絕.訊息中之參數名以同一函數之 `name: 'fpOut'` 給定,不自行替換字首.
- 盤點指令(`git grep --untracked -nE '<樣式>' -- src`):
  - `fsIsFile\(`、`readInp\(`、`writeOut\(`:各 1 處(`proc.mjs`);`readFileSync`:1 處(`readInp.mjs`).
  - `writeFile|createWriteStream|copyFile|rename`:只有 `base64.mjs` 之 JSDoc 範例一處.
  - `does not exist|\$\{fp`:0 處(訊息不帶路徑).
- Windows 之名稱: 帶副檔名之裝置名(`NUL.png`、`con.jpg`)可寫出、列舉、讀回與刪除,照收;只拒不帶副檔名者(實際上為資料夾名,因輸出檔必有副檔名)與以點、空白結尾者(判定在 wsemi).
- 已知限制(刻意): 暫存檔名碰撞(同一毫秒、同一亂數)得 `EEXIST` 而失敗:檔名含行程代號、毫秒與亂數且寫入為同步,機率可忽略,不重試;目標正被其他程式開啟時,Windows 上可能以 `code: 'EPERM'` 拒絕(不改為直接覆寫);目標有多個硬連結者只有所給之名稱得到新內容;原檔之權限設定不沿用.
- 測試: `test/unit-write.test.mjs`、`test/unit-input.test.mjs`(檔案連結以 `test/tools/withFileLink.mjs` 建立,無權建立者於 fs 層模擬).

## R-IO-02 路徑於呼叫當下定案

- 依據: 跨套件規格〈輸入參數之檢測機制〉V25.
- 規則: 公開函數收到之路徑參數,於第一個等待之後才用到檔案系統者,須在檢測之後、任何等待之前以 wsemi `fsGetAbsPath` 轉為絕對路徑(不自寫),其後只用該值;取副檔名與訊息仍用原字串.第一個等待之前即用畢者不轉.理由:工作目錄是行程層級之狀態,相對路徑於使用時才解析,呼叫端於等待中 `process.chdir` 即寫到另一夾(同名檔被覆蓋).
  - `fsGetAbsPath`: 非字串與只有空白者原樣(`path.resolve('')` 即工作目錄;此類之副檔名為空,先由 sharp 拒絕,到不了寫檔);Windows 用 `path.resolve`,完整路徑原樣,尾端之分隔字元保留(被消去者,原本拒收之 `a.png/` 即成為可寫),沒有分享名之 `\\a.png` 依目前磁碟解析;posix 只接於工作目錄之後,不以字面消去 `..`(連結之後之 `..` 為所指處之上層),工作目錄取實際所在而不用 Node 之快取;取不到工作目錄者原樣,由寫檔回報.
- 站點全集(公開入口之路徑參數):

  | 參數 | 入口 | 用在 | 判定 |
  |---|---|---|---|
  | `fpInp` | `proc`、`convert`、`resize`、`crop`、`base64` | `procCore` 之 `fsIsFile`、`readInp`(皆同步,第一個等待之前) | 刻意不套 |
  | `fpOut` | `proc`、`convert`、`resize`、`crop` | `writeOut`(等待之後) | 已套 |
  | (內部 `out.<ext>`) | `base64` | 只取副檔名,不寫檔 | 刻意不套 |

- 盤點指令: `git grep --untracked -nE 'fp(Inp|Out)' -- src` 逐一對上表;`git grep --untracked -nE 'fsGetAbsPath\(|writeOut\(' -- src`:`proc.mjs` 各 1 處呼叫,`writeOut` 之引數為轉換後之值.
- 測試: `test/unit-cwd.test.mjs`(子行程呼叫後立即切換工作目錄;拒絕之訊息與代碼同絕對路徑者).轉換本身由 wsemi 測.

## R-DOC-01 文件與範例

- 規則: JSDoc 之 `@param` 與函數簽章一致,回傳寫實際 resolve 之值;`@example`、README〈用法〉與 `g_*.mjs` 之選項名須為 sharp 或本套件確有者(拼錯之編碼選項 sharp 不提示).改動選項或範例後,全部範例實跑一次.公開可用之選項(含 `debug`、`funLog`)皆須列於 `proc` 之 `@param`.
- 盤點指令: `git grep --untracked -nE 'compressionLevel' -- src README.md 'g_*.mjs' test`,逐一確認拼字;README 之 API 表由 JSDoc 產生,不手改.

## 已知限制(格式支援,依 sharp 0.35.6 實測)

- `jp2`/`jxl`: 取決於 libvips 之建置支援.
- opt 鍵之值域外之值(`density: 0`、裁切鍵為負等)由 sharp 拒絕,其訊息帶值;同時進行多次呼叫時,libvips 之錯誤訊息可能含他次呼叫之內容(共用之錯誤緩衝),判斷以是否 reject 為準.

## 測試與改動範圍

- 指令: `npm test`(mocha --parallel,`test/*.test.mjs`).本套件無 e2e,任何改動皆跑全部測試.
- 標準輸出檔(`test/cocktail_true_*`)釘住 `convert`、`resize`、`crop`、`base64` 之輸出位元組.

## 破壞性變更紀錄

見 README〈Breaking changes〉.
