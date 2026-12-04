# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

本檔 2026-12-04 新建.

## 定位

本套件為以 sharp 為核心之圖片處理封裝(`src/WImageProc.mjs`:`proc`、`convert`、`resize`、`crop`、`base64`),`convert`/`resize`/`crop`/`base64` 皆轉呼叫 `src/proc.mjs`.影像之編解碼與各格式之編碼選項歸 sharp,本套件只組合其呼叫、讀寫檔與組 data URL.

## R-OPT-01 opt 之讀取與轉傳

- 依據: 跨套件規格〈輸入參數之檢測機制〉K3、K4、V4、V5、V10、§11(K3 例外).
- 規則:
  1. **opt 須為一般物件或未給**(`undefined`、`null`;判定用 wsemi `isPlainObj`):非一般物件或不可讀者,`proc`、`convert`、`resize`、`crop`、`base64` 五個入口皆 reject `invalid opt: must be a readable object`,先於存取輸入檔(單一落點 `src/chkOpt.mjs`;理由:五入口皆讀裁切嚴格鍵或轉呼叫 `proc`).
  2. `proc` 自用之鍵(`funGetWidth`、`funGetHeight`、`funGetSize`、`cropLeft`、`cropTop`、`cropWidth`、`cropHeight`、`density`、`returnBase64`、`background`、`heif` 之 `compression`)一律經 wsemi `getOptReader` 讀,不用 `lodash get(opt, …)`;只讀自有屬性.
  3. **裁切四鍵決定輸出內容,屬 K3 例外**:以 `rd.strict` 讀,給了而非有效數字(`isenum`)即 reject `invalid opt.<鍵>: must be a valid number`,先於讀檔與回呼;`null`、`undefined` 為未給.**四鍵須全給或全不給**(V10 跨鍵依賴):給了任一鍵而未齊,reject `invalid opt.<第一個未給之鍵>: must be a valid number when any crop option is given`(`0` 為已給).值域不在本層檢查(由 sharp 拒絕).
  4. 其餘鍵非預期者視為未給取預設:回呼為函數;`density` 以 `isenum` 判定、`cint` 轉整數(四捨五入不可拿掉:小數密度會改變輸出尺寸),預設 96,值域由 sharp 檢;`returnBase64` 為布林.
  5. `background` 只讀不檢(未給取 `'#fff'`),且於編碼時才讀(呼叫端回呼中改寫 `opt.background` 者仍生效).
  6. `kpFormat` 所列格式(png、jpg、jpeg、webp、avif、heif、gif、tiff)之編碼選項以 `...opt` 轉傳 sharp,由 sharp 檢測(V8);`tif`、`jpe` 等未列之副檔名走 `toFormat`,不轉傳編碼選項.
- 盤點指令: Grep `src/` 搜 `chkOpt\(`(五個入口各一)與 `get\(opt|isnum`(應無命中).
- 站點全集與判準: `chkOpt` 之呼叫五處(`proc.mjs`、`convert.mjs`、`resize.mjs`、`crop.mjs`、`base64.mjs`);`kpFormat` 之轉傳共八處.新增入口須呼叫 `chkOpt` 並補測試.
- 已知限制: `convert`、`resize`、`base64` 以 `null` 覆寫使用端之裁切鍵,`crop` 以位置參數覆寫(使用端之裁切鍵不裁切亦不拒絕).
- 測試: `test/unit-opt.test.mjs`.

## R-NUM-01 像素值之檢測(單一擁有者:`src/toPx.mjs`)

- 規則:
  1. 像素值先判型別、再以 `cint` 四捨五入、再判值域(上限 100000000),訊息不帶值;檢測之值即傳給 sharp 之值.
  2. `funGetWidth`、`funGetHeight`、`funGetSize` 之回值: `isenum(v, { gt: 0 })`,否則 `invalid <名稱>: must be a positive number`;四捨五入後須在 1~100000000,否則 `invalid <名稱>: must be a number that rounds to an integer from 1 to 100000000`.名稱為 `ret for funGetWidth`、`ret for funGetHeight`、`ret.width for funGetSize`、`ret.height for funGetSize`.
  3. `crop` 之四個位置參數為必須參數: `isenum`,否則 `invalid <名稱>: must be a valid number`;四捨五入後 `left`、`top` 在 0~100000000,`width`、`height` 在 1~100000000(寬高 0 於 libvips 無法產出),否則值域訊息;先於讀寫檔.
- 盤點指令: Grep `src/` 搜 `funGet|toPx|cint\(`.
- 站點全集: 回呼四處(`src/proc.mjs`)、位置參數四處(`src/crop.mjs`);`proc` 之裁切鍵與 `density` 刻意不套值域(見 R-OPT-01).
- 已知限制: `funGetWidth` 與 `funGetHeight` 同給時只用寬度(以 `funGetSize` 同時指定);超出影像範圍之裁切由 sharp(libvips)拒絕.
- 測試: `test/unit-range.test.mjs`、`test/unit-opt.test.mjs`.

## R-MIME-01 data URL 之 MIME(單一擁有者:`src/ext2mime.mjs`)

- 規則: MIME 一律取 wsemi `getFileType(ext).acp`,不自寫副檔名對照表;查無(含 `getFileType` 對 `''` 回全表、對未收錄回 `null`)落 `application/octet-stream`.
- 站點全集: `src/buf2b64.mjs` 為唯一使用者.
- 測試: `test/unit-ext2mime.test.mjs`(含解碼後內容之檔頭與宣告之 MIME 一致).

## R-FMT-01 輸出格式

- 規則:
  1. 不支援之格式不另立本套件訊息,由 sharp 拒絕(`bmp`:sharp 無 BMP 輸出;`heic`:HEVC,預建 libvips 無法編碼).
  2. `heif`: sharp 之 `compression` 為必要選項,未給(`undefined`、`null`)取 `'av1'`(預建 libvips 只能編出 AV1;內容之 ftyp 為 `avif`),使用端給值照轉傳.
- 測試: `test/unit-format.test.mjs`.

## 已知限制(格式支援,依 sharp 0.35.5 實測)

- `jp2`/`jxl`: 取決於 libvips 之建置支援.
- `heif` 之 data URL 標 `image/heif`(依副檔名),內容為 AV1 編碼.
- 編碼選項 `force: false` 時 sharp 保留輸入格式,data URL 之 MIME 仍依輸出副檔名,與內容不符(排程第 904 項另案).
- AVIF 之 `speed` 預設值不被 sharp 讀取(sharp 之對應選項為 `effort`).
- opt 鍵之值域外之值(`density: 0`、裁切鍵為負等)由 sharp 拒絕,其訊息帶值.

## 測試與改動範圍

- 指令: `npm test`(mocha --parallel,`test/*.test.mjs`).本套件無 e2e,任何改動皆跑全部測試.
- 標準輸出檔(`test/cocktail_true_*`)釘住 `convert`、`resize`、`crop`、`base64` 之輸出位元組.

## 破壞性變更紀錄

見 README〈Breaking changes〉.
