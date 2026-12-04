# 狀態

本檔記 w-image-proc 各功能之**現況**(做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本);只記現況、不寫過程.

本檔 2026-12-04 新建.

## 圖片處理 `WImageProc`(`proc`、`convert`、`resize`、`crop`、`base64`)

- 現況: 已實作.`package.json` 版本 1.0.74;1.0.74 之後有下列未發布之改動(破壞性見 README〈Breaking changes〉):
  - data URL 之 MIME 改取 wsemi `getFileType`(R-MIME-01):`avif`、`tif`、`tiff`、`jpe` 不再標 `application/octet-stream`.
  - 回呼回值與 `crop` 位置參數之型別與值域檢查(R-NUM-01).
  - opt 經 `getOptReader` 讀取,數值鍵以 `isenum` 判定;裁切四鍵給了而無效或未齊即拒絕;非一般物件或不可讀之 opt 五個入口皆拒絕(R-OPT-01).
  - `bmp` 不再列為支援格式;`heif` 以 AV1 產出(R-FMT-01).
- 依賴: wsemi(本機安裝 1.9.95)、sharp(本機安裝 0.35.5).
- 測試: `npm test`;`test/{base64,convert,crop,resize}.test.mjs`(標準輸出檔)、`test/unit-ext2mime.test.mjs`、`test/unit-format.test.mjs`、`test/unit-opt.test.mjs`、`test/unit-range.test.mjs`.
- 驗證: 2026-12-04 全套 333 案綠(0 失敗、0 略過).
- 已知缺口: 見規則帳本〈已知限制〉;排程第 904 項(未做):`force: false` 與 `heif` 之 data URL MIME 依實際格式、編碼選項鍵值為 `undefined`／`null` 時蓋掉套件預設.
- 待辦: 發布(`dist/`、`docs/` 由 `script.txt` 流程產製).
