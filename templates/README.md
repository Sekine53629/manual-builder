# templates/ — 組み込みの定型書式

アプリに同梱する定型書式（Markdown）です。ビルド時に取り込まれ、エディタの「定型書式」一覧と
「章を挿入 → 定型書式から作成」に出ます。利用者が登録した書式は、保存フォルダの `_templates/` に同じ形式で保存されます。

## 書式ファイルの形

```markdown
---
title: 処方修正報告書
subtitle: 疑義照会簡素化プロトコルに基づく事後報告
category: 疑義照会プロトコル
description: 簡素化対象項目で処方を修正して調剤したときの報告様式
templateVersion: 1.0
---

{{医療機関名}} 御中 …
```

- `category`（一覧の分類。省略時はフォルダ名）/ `description`（説明）/ `templateVersion`（書式の版）は書式の管理用です。章として複製すると外れ、代わりに
  `template: builtin:<パス>@<版>`（複製元）が入ります
- `{{名前}}` は差し込み項目です。マニュアル情報の「差し込み項目」（`manual.json` の `variables`）の値に置き換わり、
  値が無いと記入欄（下線の空欄）になります。`{{名前:12}}` で空欄の幅を全角 12 文字分にできます
- 組み込みの書式は公開リポジトリに入るため、特定の薬局・医療機関の名前や連絡先は書かず、差し込み項目にします

## 収録している書式

| 分類 | ファイル | 内容 |
|---|---|---|
| 疑義照会プロトコル | `gigi-protocol/01-agreement.md` | 合意書（薬剤師法第 23 条第 2 項の同意を包括的に得る） |
| 疑義照会プロトコル | `gigi-protocol/02-protocol-items.md` | 別紙: 簡素化の対象項目一覧（採用欄・報告要否付き） |
| 疑義照会プロトコル | `gigi-protocol/03-change-report.md` | 処方修正報告書（事後報告書、FAX 用） |
| 疑義照会プロトコル | `gigi-protocol/04-tracing-report.md` | 服薬情報提供書（残薬調整・一包化の理由を伝えるトレーシングレポート） |
| 疑義照会プロトコル | `gigi-protocol/05-pharmacy-procedure.md` | 薬局内の運用手順（判断・説明・記録・報告・改定と署名） |
| 疑義照会プロトコル | `gigi-protocol/06-amendment.md` | 改定確認書（改定内容・版・適用開始日、甲乙の署名欄） |

## プロトコルの表（`[[protocol:…]]`）

疑義照会プロトコルの書式には、`manual.json` の `protocol`（医療機関ごとの取り決め）から自動で作る表を置いています。
行に単独で書くと、描画時に表へ置き換わります（`protocol` が無いときは全項目に「採用 □」の協議用の表）。

| 記法 | 内容 |
|---|---|
| `[[protocol:summary]]` | 現在のパターン・報告方式・版 |
| `[[protocol:items]]` | 対象項目（条件・除外・報告要否・**適用開始日と版**） |
| `[[protocol:exclusions]]` | 対象外の医薬品（適用開始日つき） |
| `[[protocol:report-checklist]]` | 処方修正報告書の該当項目チェック欄（採用項目だけ） |
| `[[protocol:report-rule]]` | 報告が必要な項目の 1 文 |
| `[[protocol:history]]` | 改定履歴（版・適用開始日・内容・署名日・署名者・署名待ち） |
| `[[protocol:latest-changes]]` | 最新版の変更内容（改定確認書） |
| `[[protocol:signature]]` | 甲乙の署名欄（自署・署名日、対象の版） |

`protocol` の形とパターン（A 基本型 / B 標準型 / C 拡張型）は `docs/protocol-patterns.md` を参照してください。

項目の選び方と出典は `docs/research/gigi-protocol-survey.md` を参照してください。
