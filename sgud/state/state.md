# 狀態

本檔記 w-image-proc 各功能之**現況**(做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本);只記現況、不寫過程.

本檔 2026-12-04 新建.

## 圖片處理 `WImageProc`(`proc`、`convert`、`resize`、`crop`、`base64`)

- 現況: 已實作.`package.json` 版本 1.0.95.各版之破壞性變更見 README〈Breaking changes〉.
- 晚於 1.0.95 之改動:
  - 輸入圖片先依 EXIF 方向轉正;回呼所得之寬高為實際處理之圖之尺寸(向量圖依 `density`,照片已轉正)(R-GEOM-01).
  - `force: false` 而實際輸出非 jpeg 者保留透明通道(R-FMT-01).
  - 輸入檔讀取失敗之訊息固定,`code`、`cause` 另附;寫檔失敗而暫存檔清除不了者附 `numLeftover`(R-IO-01).
  - 轉交 sharp 之選項不受 `Object.prototype` 上之鍵影響;`opt` 之檢查改用讀取器之 `assertOpt()`(R-OPT-01).
- 1.0.95 起:
  - 五個入口共用內部函數 `procCore`,`opt` 原樣交給同一個讀取器,收拒、讀取時點與回呼中改寫之結果相同(R-OPT-01).
  - 編碼選項值為 `undefined`、`null` 者與 `background: null` 視為未給,取套件預設(R-OPT-01).
  - 寫檔改為原子寫入,失敗時原檔不變;訊息不帶路徑(R-IO-01).
  - 輸入檔收指向檔案之連結;無效輸入檔之訊息為固定詞彙(R-IO-01).
  - data URL 之 MIME 依實際輸出之格式,`heif`(AV1)標 `image/avif`(R-MIME-01).
- 依賴: wsemi(本機安裝 1.9.132)、sharp(本機安裝 0.35.6).
- 測試: `npm test`;`test/{base64,convert,crop,resize}.test.mjs`(標準輸出檔)、`test/unit-{default,density,entry,ext2mime,format,input,opt,orient,range,write}.test.mjs`;檔案連結之案用 `test/tools/withFileLink.mjs`.
- 已知缺口: 見規則帳本〈已知限制〉.檔案連結之案在無權建立檔案連結之環境以 fs 層模擬,該環境未驗真連結.

## 最近一輪

### ip1872(2026-12-30)

- 範圍: 三件外審共 15 條與每日盤查 1 條(去重後 12 件):修 7 件,只改文件 3 件,轉 wsemi 1 件(回饋 #6),不成立 1 件(Windows 帶副檔名之裝置名).
- 驗證: 單元測試 708 案綠,同一批測試對改前之 `src` 134 案紅;新舊對拍 9,207 筆,本輪刻意改變者以外 0 不同;機械變異 100 項殺 95 項,其餘 5 項為等價;逐項改回 15 項全部轉紅.
- 標準圖: 向量圖縮小之三張(`test/cocktail_true_resize[svg_to_{jpg,png,webp}]`)已換為 534x534(800px 之圖以 96 DPI 點陣化為 1067px,縮為一半).
- 主控驗收: 另寫 30 項驗證(期望值由 sharp 直接產生或依 EXIF 定義手算)全數相符,同一程式對改前之 `src` 有 24 項不符;寫檔改用 `fsWriteBufferAtomic` 之 `followLink` 與 `name`(回饋 #4、#7),收拒與訊息不變.
