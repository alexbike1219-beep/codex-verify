# verify（Codex 按鈕）

在輸入框上方加一顆「Codex」按鈕，跟其他按鈕併在同一排。

- **檢查有沒有裝**：按下後 mod 自己檢查 Node、npm、Codex（不花 token）。沒裝時，畫面跳出選項，選「一步步檢查並安裝」就會自動把偵測結果送給 Claude，由 Claude 一步步帶你裝。
- **開關**：按「Codex」打開視窗，再按一次收起；打開時專案動作按鈕暫時隱藏。
- **裝好後**：視窗顯示版本、模型、思考強度、四個功能。選好模型、強度（高／中）和功能（點了只反白，不執行），按「確定」才開始；跳出的選項視窗每個都有「取消」。檢查的是資料夾裡檔案現在的內容，**不需要 git**。
  - 審查（指定範圍）：唯讀，你用文字指定範圍，例如「檢查所有按鈕功能」。
  - 完整審查：唯讀，整個資料夾；選找 BUG、優化方案或完整確實。
  - 諮詢：唯讀，回答你的問題；問專案就讀檔案，問別的就用 Codex 自己的知識或工具，不鎖在本機檔案。
  - 幫忙：⚠ 會改檔，選完內容後還有一次「確定修改／取消」。
- **結果自己選怎麼用**：做完只跳提示，不自動貼。按「查看結果」在面板看完整原文（太長分頁，不花 token）；按「貼對話框」填進輸入框（送出後 Claude 才讀、才花 token）。Codex 會把每一次的最後回答原樣存成檔案（放在外掛自己的資料夾），所以結果不截斷，重開後也讀得回來；改版前的舊工作沒有存檔，要在 Codex 裡看。
- **模型與強度**：可選 Codex 的模型（或用預設）和思考強度高／中；工作一律在背景執行，可同時開多個。模型清單在 `presets.json` 的 `models`。
- **提交與終止都會確認**：提交後顯示「已提交，等待 Codex 回應…」，有輸出才算「執行中」；超過 20 秒沒輸出會明說。終止會結束整串程序並重新檢查，顯示「已確認結束」或「有殘留」＋「強制結束」；終止時可選保留或移除。
- **清單與刪除**：工作清單依專案資料夾保存，重開後還在。每個資料夾最多 20 筆，滿了不能開新工作、舊的不會自動消失。只有「移除」「清除已結束」會刪東西（清單項目和它的回答檔），Codex 的對話檔不動。
- **繼續／補充**：接續同一個對話（權限沿用原工作，會改檔的再確認一次），沿用同一筆工作（標題顯示「第 2 次」），不會多一筆；每一次的回答都保留，查看結果時依序接在一起；後面某一次被終止，之前完成的仍看得到。Codex 一次性執行不能插話，要補充先終止並保留，再按「繼續／補充」。
- **教學**：在面板開啟 `教學.md`。
- **不依賴別的 mod**，沒裝 project-actions 也能用。

## 自己改預設與教學

直接改這個外掛資料夾裡的 `presets.json`（預設名稱、說明、要交給 Codex 的提示、權限）和 `教學.md`。外掛更新時這兩個檔案會被蓋掉，改之前請先備份。

## English summary

This mod adds a Codex button above the prompt. When a job finishes you can read Codex's original answer in a panel (no tokens, no summary), or paste it into the prompt box to hand it to Claude only when you choose. It checks whether Node, npm and Codex are installed without using any tokens. If Codex is missing it offers a step-by-step install guide handled by Claude in the conversation. Once Codex is found, a small window lets you pick a model, an effort level and a function, then press OK: a read-only scoped review, a full read-only review, a read-only consult, or a help preset that may edit files after a second confirmation. Every popup has a Cancel choice; submission and termination are verified (process tree is ended and re-checked). Jobs run in the background, can be cancelled, resumed and extended. Presets and the tutorial are plain files you can edit.

## 安裝

先在 Claude Code 輸入框加入市集，再安裝：

```
/plugin marketplace add alexbike1219-beep/codex-verify
/plugin install verify@codex-verify
```

- 需要先在這台電腦裝好 Codex（`codex --version` 有版本），並完成登入。沒裝時按「Codex」按鈕會一步步帶你裝。
- 「幫忙」功能會直接修改資料夾裡的檔案，使用前請先備份。
- 預設的模型名稱可能和你的帳號不同，可以改外掛資料夾裡的 `presets.json`。
