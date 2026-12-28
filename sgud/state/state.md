# 狀態

本檔記 w-image-proc 各功能之**現況**(做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本);只記現況、不寫過程.

本檔 2026-12-04 新建.

## 圖片處理 `WImageProc`(`proc`、`convert`、`resize`、`crop`、`base64`)

- 現況: 已實作.`package.json` 版本 1.0.94;晚於 1.0.94 之改動(破壞性見 README〈Breaking changes〉之 `After 1.0.94`):
  - 五個入口共用內部函數 `procCore`,`opt` 原樣交給同一個讀取器,收拒、讀取時點與回呼中改寫之結果相同(R-OPT-01).
  - 編碼選項值為 `undefined`、`null` 者與 `background: null` 視為未給,取套件預設(R-OPT-01).
  - 寫檔改為原子寫入,失敗時原檔不變;訊息不帶路徑(R-IO-01).
  - 輸入檔收指向檔案之連結;無效輸入檔之訊息為固定詞彙(R-IO-01).
  - data URL 之 MIME 依實際輸出之格式,`heif`(AV1)標 `image/avif`(R-MIME-01).
- 依賴: wsemi(本機安裝 1.9.129)、sharp(本機安裝 0.35.6).
- 測試: `npm test`;`test/{base64,convert,crop,resize}.test.mjs`(標準輸出檔)、`test/unit-{entry,ext2mime,format,input,opt,range,write}.test.mjs`;檔案連結之案用 `test/tools/withFileLink.mjs`.
- 已知缺口: 見規則帳本〈已知限制〉.檔案連結之案在無權建立檔案連結之環境以 fs 層模擬,該環境未驗真連結.

## 最近一輪

### ip1760(2026-12-28)

- 範圍: 兩件外審 11 條(去重後 9 件)與排程第 904 項、第 1037 項之本套件部分,全部處理.
- 驗證: 全套 519 案綠(0 失敗);新測試對改前之 `src` 149 案紅;新舊對拍 1,232 筆,兩版皆成功之 1,115 筆輸出位元組全部相同,其餘 117 筆兩版皆拒絕;機械變異 185 項殺 175 項,其餘 10 項為等價.
- 刻意不做: `fpOut` 為連結者維持寫入其所指之檔.
