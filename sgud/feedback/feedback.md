# 回饋

本檔記任務中發現之自有套件、全域技能、全域設定之調整與抽提提案.只增不改,處置結果另記一列.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-12-04 | 全域技能 | 輸入參數檢測之收嚴改造(role-coder-for-validate Step 6〈改為嚴格〉) | 將判定由 `isnum` 改 `isenum` 時,須逐站查「新拒收之值落到哪裡」:落到「視為未給／略過該步」之站點,原本由下層報錯之值(如 `Infinity`)會變成靜默成功(本套件之裁切:改前報錯,僅改判定則寫出未裁切之圖).建議於該條加一句:收嚴前後逐值比對成敗,不得由失敗變成功 | `src/crop.mjs` 之位置參數檢查與其測試 `test/unit-opt.test.mjs` |
| 2026-12-04 | 全域技能 | role-coder-for-validate(Step 6 漏做掃描) | 以 `{ 套件預設, ...opt }` 合併預設與使用端設定者,使用端某鍵值為 `undefined` 時會蓋掉套件預設(下層改用它自己的預設,必要選項則直接失敗),與「undefined／null 取預設」之約定不符;建議列入掃描項,並以該鍵給 `undefined` 之案驗 | `src/proc.mjs` 之 `kpFormat`;實測 jpg `quality`、png `compressionLevel`、webp `lossless` 給 `undefined` 時輸出與未給不同 |
| 2026-12-04 | 全域技能 | role-coder-for-test(§6.3) | opt 改用 wsemi `getOptReader` 後,以原型鏈物件(`Object.create(proto)`)測「只讀自有屬性」時整份 opt 即屬非一般物件,逐鍵退回舊讀法之變異以輸出觀察不到;須另以 `opt.debug` 之逐鍵警告或逐鍵可觀察之鍵驗 | `test/unit-opt.test.mjs`;變異批次中裁切鍵之退回僅由警告案殺死 |
