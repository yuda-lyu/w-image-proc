# 狀態

本檔記 w-image-proc 各功能之**現況**(做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本);只記現況、不寫過程.

本檔 2026-12-04 新建.

## 圖片處理 `WImageProc`(`proc`、`convert`、`resize`、`crop`、`base64`)

- 現況: 已實作.`package.json` 版本 1.0.97.各版之破壞性變更見 README〈Breaking changes〉.
- 晚於 1.0.97 之改動:
  - 路徑定案改用 wsemi `fsGetAbsPath`,不自寫:Windows 上沒有分享名之 `\\a.png` 由拒收改為依目前磁碟解析;Linux、macOS 取工作目錄之實際所在(R-IO-02).
- 1.0.97 起:
  - 相對之 `fpOut` 依呼叫當下之工作目錄,處理期間切換工作目錄不影響寫到哪裡(R-IO-02).
- 1.0.96 起:
  - 輸入圖片先依 EXIF 方向轉正;回呼所得之寬高為實際處理之圖之尺寸(向量圖依 `density`,照片已轉正)(R-GEOM-01).
  - `force: false` 而實際輸出非 jpeg 者保留透明通道(R-FMT-01).
  - 輸入檔讀取失敗之訊息固定,`code`、`cause` 另附;寫檔失敗而暫存檔清除不了者附 `numLeftover`(R-IO-01).
  - 轉交 sharp 之選項不受 `Object.prototype` 上之鍵影響;`opt` 之檢查改用讀取器之 `assertOpt()`(R-OPT-01).
  - 向量圖縮小之三張標準圖(`test/cocktail_true_resize[svg_to_{jpg,png,webp}]`)為 534x534(800px 之圖以 96 DPI 點陣化為 1067px,縮為一半).
- 1.0.95 起:
  - 五個入口共用內部函數 `procCore`,`opt` 原樣交給同一個讀取器,收拒、讀取時點與回呼中改寫之結果相同(R-OPT-01).
  - 編碼選項值為 `undefined`、`null` 者與 `background: null` 視為未給,取套件預設(R-OPT-01).
  - 寫檔改為原子寫入,失敗時原檔不變;訊息不帶路徑(R-IO-01).
  - 輸入檔收指向檔案之連結;無效輸入檔之訊息為固定詞彙(R-IO-01).
  - data URL 之 MIME 依實際輸出之格式,`heif`(AV1)標 `image/avif`(R-MIME-01).
- 依賴: wsemi(本機安裝 1.9.138)、sharp(本機安裝 0.35.6).
- 測試: `npm test`;`test/{base64,convert,crop,resize}.test.mjs`(標準輸出檔)、`test/unit-{cwd,default,density,entry,ext2mime,format,input,opt,orient,range,write}.test.mjs`;檔案連結之案用 `test/tools/withFileLink.mjs`,切換工作目錄之案用 `test/tools/lateChdirChild.mjs`.
- 已知缺口: 見規則帳本〈已知限制〉.檔案連結之案在無權建立檔案連結之環境以 fs 層模擬,該環境未驗真連結.

## 最近一輪

### 改用共用函數(2027-01-03)

- 自寫之 `toAbsPath` 改用 wsemi `fsGetAbsPath`(R-IO-02);全套 732 通過、0 失敗(少去只驗自寫函數之 6 案);機械變異 1 項,被殺.

### ip2096(2027-01-01)

- 相對 `fpOut` 於呼叫當下定案(R-IO-02);全套 738 通過、0 失敗;新增案對改前之 `src` 6 案紅;機械變異 29 項全殺.
