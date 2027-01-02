# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

System Thinking Diagram: 純瀏覽器端的因果環路圖與存量流量圖編輯器。使用者操作方式見 `README.md`。

## 指令

需要 Node.js 22.12 以上。

```sh
npm run dev
npm run lint                              # oxlint
npm test                                  # vitest，執行一次就結束
npx vitest run src/lib/loops.test.ts      # 只跑一個檔案
npx vitest run -t "負向連線為偶數"          # 依測試名稱篩選
npm run build                             # 先型別檢查（tsc -b），再建置到 dist/
```

`npm test` 不做型別檢查，`npm run build` 才會。push 到 `main` 會執行 lint、測試與建置，通過後部署到 GitHub Pages。

`vite.config.ts` 的 `base` 必須與 repo 名稱一致。

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles use their default label names. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
