# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

本檔 2026-12-04 新建;2026-12-28 改 R-OPT-01、R-NUM-01、R-MIME-01、R-FMT-01,新增 R-IO-01、R-DOC-01.

## 定位

本套件為以 sharp 為核心之圖片處理封裝(`src/WImageProc.mjs`:`proc`、`convert`、`resize`、`crop`、`base64`),五個入口皆轉呼叫 `src/proc.mjs` 之內部函數 `procCore`.影像之編解碼與各格式之編碼選項歸 sharp,原子寫檔歸 wsemi,本套件只組合其呼叫、讀寫檔與組 data URL.

## R-OPT-01 opt 之讀取與轉傳

- 依據: 跨套件規格〈輸入參數之檢測機制〉K2、K3、K4、V4、V5、V8、V10、§11(K3 例外).
- 規則:
  1. **opt 須為一般物件或未給**(`undefined`、`null`;判定用 wsemi `isPlainObj`):非一般物件或不可讀者,五個入口皆 reject `invalid opt: must be a readable object`,先於存取輸入檔(判定在 `src/chkOpt.mjs`,只由 `procCore` 呼叫一次).
  2. **五個入口共用 `procCore(fpInp, fpOut, opt, fix)`,`opt` 原樣交給同一個讀取器**,不得先展開或複製(展開會提早觸發存取器、丟掉不可列舉之自有鍵,並使回呼中之改寫失效).入口不採用使用端之某鍵者,以 `fix`(`{ 鍵: 定值 }`)指定:所列之鍵採定值,完全不讀 `opt` 之同名鍵(無效值不拒絕,存取器不觸發).`fix` 只由入口以程式常數給予,公開入口不得有可傳入它之參數;判定只看 `fix` 之自有屬性.
     - `convert`、`resize`:裁切四鍵為 `null`,`returnBase64` 為 `false`;`base64`:裁切四鍵為 `null`,`returnBase64` 為 `true`;`crop`:裁切四鍵為位置參數,`returnBase64` 為 `false`;各入口另固定之回呼鍵見該檔.
  3. 本套件自用之鍵一律經 wsemi `getOptReader` 讀,不用 `lodash get(opt, …)`;只讀自有屬性(含不可列舉者).數值鍵用 `rd.num`、`rd.strictNum`.
  4. **裁切四鍵決定輸出內容,屬 K3 例外**:以 `rd.strictNum` 讀,給了而非有效數字即 reject `invalid opt.<鍵>: must be a valid number`,先於讀檔與回呼;`null`、`undefined` 為未給.**四鍵須全給或全不給**(V10 跨鍵依賴):給了任一鍵而未齊,reject `invalid opt.<第一個未給之鍵>: must be a valid number when any crop option is given`(`0` 為已給).值域不在本層檢查(由 sharp 拒絕).
  5. 其餘鍵非預期者視為未給取預設:回呼為函數;`density` 以 `rd.num` 讀、`cint` 轉整數(四捨五入不可拿掉:小數密度會改變輸出尺寸),預設 96,值域由 sharp 檢;`returnBase64` 為布林.
  6. `background` 只讀不檢:`undefined`、`null` 或讀取拋錯為未給,取 `'#fff'`,其餘原樣交給 sharp.
  7. **編碼選項**:`kpFormat` 所列格式(png、jpg、jpeg、webp、avif、heif、gif、tiff)以 `...getOptEnc()` 併在套件預設之後轉傳 sharp,由 sharp 檢測(V8).轉傳者為 `opt` 去掉 `KEYS_OWN`(本套件自用之鍵)並去掉值為 `undefined`、`null` 者(未給不得蓋掉套件預設);某鍵讀取拋錯即 reject `invalid opt.<鍵>: must be a readable value`.`tif`、`jpe` 等未列之副檔名走 `toFormat`,不轉傳編碼選項.新增自用之鍵時須同時列入 `KEYS_OWN`,並先確認 sharp 無同名之編碼選項.
  8. **讀取時點**:`background` 與編碼選項於編碼時才讀,有回呼者即在回呼完成之後(回呼中改寫 `opt` 者生效);無回呼者須於呼叫當下(回傳 Promise 之前)讀完全部選項,故 `procCore` 於無回呼之路徑上、編碼之前不得有 `await`.
- 盤點指令(於 repo 根,`git grep --untracked -nE '<樣式>' -- src`):
  - `chkOpt\(`:1 處(`proc.mjs` 之 `procCore`).
  - `procCore\(`:5 處(`proc`、`convert`、`resize`、`crop`、`base64` 各一).
  - `\.\.\.opt\b|get\(opt|isnum`:0 處.
  - `\.\.\.getOptEnc\(\)`:8 處(`kpFormat` 之八個格式).
  - `Object\.hasOwn`:2 處(`fix` 與 `kpFormat` 之查鍵);不得以 `in` 或直接取值判有無.
- 站點判準: 新增入口須以 `procCore` 實作、不採用之鍵寫入 `fix`,並補 `test/unit-entry.test.mjs` 之五入口對照.
- 已知限制(刻意):
  - `convert`、`resize`、`base64` 不採用使用端之裁切鍵,`crop` 以位置參數為準(使用端之裁切鍵不裁切亦不拒絕).
  - 有回呼者於呼叫未完成期間改寫同一個 `opt`,會影響該次呼叫;同時進行多次呼叫者每次各給一個物件.
- 測試: `test/unit-opt.test.mjs`、`test/unit-entry.test.mjs`、`test/unit-input.test.mjs`.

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
- 測試: `test/unit-format.test.mjs`.

## R-IO-01 輸入檔與寫檔

- 依據: 跨套件規格〈輸入參數之檢測機制〉V19、V20.
- 規則:
  1. **輸入檔**: `fpInp` 須為既有檔案,以 wsemi `fsIsFile(fpInp, { followLink: true })` 判定:指向檔案之連結視為檔案;懸空之連結、指向資料夾者、資料夾、不存在者、非有效字串皆 reject `invalid fpInp: must be an existing file`.訊息為固定詞彙,不帶輸入值.
  2. **寫檔**(單一落點 `src/writeOut.mjs`): 以 wsemi `fsWriteBufferAtomic` 先完整寫入同資料夾之暫存檔再取代 `fpOut`,`createParent: false`;失敗時依其回傳之 `error` reject,原檔不變且不留暫存檔.`src/` 不得直接覆寫目標.輸入與輸出為同一檔者可用(輸入已整份讀入).
  3. 寫檔失敗之訊息為固定詞彙、不帶路徑,參數名為 `fpOut`:`invalid fpOut: …` 或 `failed to write fpOut: …`;系統錯誤碼保留於 `err.code`.
  4. `fpOut` 本身為連結者,寫入其所指之檔(含目標尚不存在者)而連結保留;`fsWriteBufferAtomic` 不經連結寫入,故先以 `fsRealPath` 解出實際位置.連結之目標解不出者,由 `fsWriteBufferAtomic` 拒絕.
- 盤點指令(`git grep --untracked -nE '<樣式>' -- src`):
  - `fsIsFile\(`:1 處(`proc.mjs`);`writeOut\(`:1 處(`proc.mjs`).
  - `writeFile|createWriteStream|copyFile|rename`:只有 `base64.mjs` 之 JSDoc 範例一處.
  - `does not exist|\$\{fp`:0 處(訊息不帶路徑).
- 已知限制(刻意): 目標正被其他程式開啟時,Windows 上可能以 `code: 'EPERM'` 拒絕(不改為直接覆寫);目標有多個硬連結者只有所給之名稱得到新內容;原檔之權限設定不沿用.
- 測試: `test/unit-write.test.mjs`、`test/unit-input.test.mjs`(檔案連結以 `test/tools/withFileLink.mjs` 建立,無權建立者於 fs 層模擬).

## R-DOC-01 文件與範例

- 規則: JSDoc 之 `@param` 與函數簽章一致,回傳寫實際 resolve 之值;`@example`、README〈用法〉與 `g_*.mjs` 之選項名須為 sharp 或本套件確有者(拼錯之編碼選項 sharp 不提示).改動選項或範例後,全部範例實跑一次.
- 盤點指令: `git grep --untracked -nE 'compressionLevel' -- src README.md 'g_*.mjs' test`,逐一確認拼字;README 之 API 表由 JSDoc 產生,不手改.

## 已知限制(格式支援,依 sharp 0.35.6 實測)

- `jp2`/`jxl`: 取決於 libvips 之建置支援.
- opt 鍵之值域外之值(`density: 0`、裁切鍵為負等)由 sharp 拒絕,其訊息帶值;同時進行多次呼叫時,libvips 之錯誤訊息可能含他次呼叫之內容(共用之錯誤緩衝),判斷以是否 reject 為準.

## 測試與改動範圍

- 指令: `npm test`(mocha --parallel,`test/*.test.mjs`).本套件無 e2e,任何改動皆跑全部測試.
- 標準輸出檔(`test/cocktail_true_*`)釘住 `convert`、`resize`、`crop`、`base64` 之輸出位元組.

## 破壞性變更紀錄

見 README〈Breaking changes〉.
