# 回饋

本檔記任務中發現之自有套件、全域技能、全域設定之調整與抽提提案.只增不改,處置結果另記一列.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-12-04 | 全域技能 | 輸入參數檢測之收嚴改造(role-coder-for-validate Step 6〈改為嚴格〉) | 將判定由 `isnum` 改 `isenum` 時,須逐站查「新拒收之值落到哪裡」:落到「視為未給／略過該步」之站點,原本由下層報錯之值(如 `Infinity`)會變成靜默成功(本套件之裁切:改前報錯,僅改判定則寫出未裁切之圖).建議於該條加一句:收嚴前後逐值比對成敗,不得由失敗變成功 | `src/crop.mjs` 之位置參數檢查與其測試 `test/unit-opt.test.mjs` |
| 2026-12-04 | 全域技能 | role-coder-for-validate(Step 6 漏做掃描) | 以 `{ 套件預設, ...opt }` 合併預設與使用端設定者,使用端某鍵值為 `undefined` 時會蓋掉套件預設(下層改用它自己的預設,必要選項則直接失敗),與「undefined／null 取預設」之約定不符;建議列入掃描項,並以該鍵給 `undefined` 之案驗 | `src/proc.mjs` 之 `kpFormat`;實測 jpg `quality`、png `compressionLevel`、webp `lossless` 給 `undefined` 時輸出與未給不同 |
| 2026-12-04 | 全域技能 | role-coder-for-test(§6.3) | opt 改用 wsemi `getOptReader` 後,以原型鏈物件(`Object.create(proto)`)測「只讀自有屬性」時整份 opt 即屬非一般物件,逐鍵退回舊讀法之變異以輸出觀察不到;須另以 `opt.debug` 之逐鍵警告或逐鍵可觀察之鍵驗 | `test/unit-opt.test.mjs`;變異批次中裁切鍵之退回僅由警告案殺死 |
| 2026-12-28 | 自有套件 | wsemi `fsWriteBufferAtomic`、`fsWriteTextAtomic` | #4 建議新增選項(例如 `followLink: true`,預設不變):目標本身為連結時,先解出實際位置再於該處原子寫入,連結保留.現況一律以 `EINVAL` 拒絕,由直接覆寫改用者若要維持「經連結寫入」,須各自以 `fsGetEntryKind` 加 `fsRealPath` 重寫同一段;另有一個自有套件已自寫同形之函數.另建議可指定訊息中之參數名(現況固定為 `fp`,呼叫端參數名不同者須自行替換字首) | `src/writeOut.mjs` 之 `toTarget` 與訊息替換;`test/unit-write.test.mjs` |
| 2026-12-28 | 全域技能 | role-coder-for-validate(Step 6 漏做掃描) | #5 建議加一項:以物件作對照表或選項表,而用外部值或固定鍵查「有無此鍵」時,`in` 與直接取值都會認到原型鏈上之名稱(`constructor`、被加到 `Object.prototype` 之同名鍵),一律 `Object.hasOwn`;並以副檔名 `constructor` 之類輸入各補一案 | `src/proc.mjs` 之 `kpFormat` 與 `rdFix`;改前以 `constructor` 為副檔名時得到內部之型別錯誤 |
| 2026-12-30 | 自有套件 | wsemi `fsWriteBufferAtomic`、`fsWriteTextAtomic` | #6 暫存檔名由時刻與亂數組成,同名者已存在時以 `EEXIST` 失敗而不重試.建議遇 `EEXIST` 換一個暫存檔名再試(有次數上限),使同一毫秒寫同一目標之多個呼叫不會偶發失敗 | 固定時刻與亂數並預放同名暫存檔,`proc` 以 `failed to write fpOut: operation failed (code EEXIST)` 拒絕;規則帳本 R-IO-01〈已知限制〉 |
| 2026-12-30 | 自有套件 | wsemi `fsWriteBufferAtomic` | #7 承接 #4:wsemi 1.9.132 已有 `followLink` 與 `name` 選項(原提案兩點皆已提供).`src/writeOut.mjs` 之 `toTarget` 與字首替換可改用它們而刪去;屬行為不變之簡化,本輪未做,留待下一輪以既有之連結案驗證後改 | 已安裝之 wsemi 1.9.132 之 `src/fsWriteBufferAtomic.mjs`;`src/writeOut.mjs` |
| 2026-12-30 | 全域技能 | role-coder-for-validate(Step 6 漏做掃描) | #8 建議加一項:把選項物件轉交第三方套件時,該套件多以 `options.x` 直接取值,會讀到 `Object.prototype` 上之同名鍵;除了使用端給的鍵,本套件自己組的物件(縮放、建構等)也要以無原型之物件轉交,並以該套件型別檔所列之全部鍵逐一實測(它也可能先以展開複製成一般物件,使無原型失效) | `src/proc.mjs` 之 `toOwn`;`test/unit-entry.test.mjs` 之原型鍵各案 |
| 2026-12-30 | 處置 | #4、#7 | 已採:wsemi 1.9.132 提供 `followLink` 與 `name`,`src/writeOut.mjs` 已改用並刪去自寫之連結解析與字首替換,收拒與訊息不變 | `src/writeOut.mjs`;`test/unit-write.test.mjs` |
| 2026-12-30 | 處置 | #6 | 不採:暫存檔名含行程代號、毫秒與 4 位亂數,寫入為同步(同一行程同一毫秒內之兩次寫入須再抽到同一亂數才會相同),實際碰撞可忽略;遇同名項目即拒絕,是為了不動到他人之檔 | wsemi `src/_fsSafe.mjs` 之 `tmpPathOf` |
| 2026-12-30 | 處置 | #5、#8 | 已採:列入全域技能 role-coder-for-validate 之下一批修改 | — |
| 2027-01-01 | 自有套件 | wsemi(新增公開函數) | #9 建議公開「路徑於呼叫當時定案為絕對路徑」之函數(例如 `fsPathAbs`):wsemi 已有內部用之 `src/_fsPathAbs.mjs` 供其檔案函數使用,但使用端若在自己的等待之前要先定案(寫檔在影像處理、網路下載之後者),只能各自重寫同一段(Windows 用 `path.resolve` 並保留尾端分隔字元、posix 不以字面消去 `..`、取不到工作目錄者原樣) | `src/toAbsPath.mjs`;規則帳本 R-IO-02;本輪另有兩個套件自寫同形之函數 |
| 2027-01-01 | 處置 | #9 | 已採:wsemi 下一版公開 `fsGetAbsPath(fp, opt)`,安裝後改用並移除自寫之 `toAbsPath` | `src/toAbsPath.mjs` |
| 2027-01-03 | 處置 | #9 | 已改用 wsemi 1.9.138 之 `fsGetAbsPath`,自寫之 `toAbsPath` 與只驗它之測試已移除 | `src/proc.mjs`;規則帳本 R-IO-02 |
