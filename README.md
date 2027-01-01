# 系統思考圖

在瀏覽器裡繪製因果環路圖（Causal Loop Diagram），並自動找出增強（R）與調節（B）環路。

線上使用：https://relyky.github.io/rx19-system-thinking-diagram/

## 操作方式

| 想做的事 | 操作 |
| --- | --- |
| 修改標題 | 點左上角的標題直接輸入；Enter 完成，Esc 取消，留空會恢復預設標題 |
| 新增變數 | 在空白處按兩下，或按「新增變數」 |
| 改名 | 在變數上按兩下，或選取後按 F2；Enter 完成，Esc 取消 |
| 調整變數寬度 | 寬度預設隨名稱展開；拖曳變數右下角可縮窄，名稱會自動換行。在右下角按兩下恢復自動寬度 |
| 建立因果連線 | 從變數邊緣的圓點拖到另一個變數的圓點 |
| 切換同向（+）／反向（−） | 點連線上的符號 |
| 改變連線的彎向 | 按住弧線往另一側拖；拖回原處會翻回來 |
| 刪除 | 選取變數或連線後按 Delete |
| 檢視環路 | 點右側清單中的環路，再點一次取消 |
| 切換色彩模式 | 點右上角的「系統／淺色／深色」；匯出的 PNG 一律是淺色 |

環路中的「−」連線數為偶數是增強環路（R），奇數是調節環路（B）。最多列出 200 個環路。

圖會自動存在目前的瀏覽器，不會上傳。要備份或換電腦使用，請用「匯出 JSON」與「匯入 JSON」；要貼到簡報或文件，請用「匯出 PNG」，標題會印在圖的左上方。匯出的檔名是「標題-日期」。

## 開發

需要 Node.js 22.12 以上。

```sh
npm install
npm run dev      # 開發伺服器
npm run lint
npm test
npm run build    # 型別檢查並建置到 dist/
npm run preview  # 預覽建置結果
```

## 部署

push 到 `main` 後，GitHub Actions（`.github/workflows/deploy.yml`）會執行 lint、測試與建置，全部通過才部署到 GitHub Pages。

`vite.config.ts` 的 `base` 必須與 repo 名稱一致，repo 改名時要一併修改。
