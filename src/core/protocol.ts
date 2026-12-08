import { renderMarkdown } from "./markdown";
// 疑義照会簡素化プロトコルの要件パターンと、書式へ差し込む表の自動生成。
// 項目・対象外医薬品の定義は公開プロトコルの調査（docs/research/gigi-protocol-survey.md）に基づく。
// 原稿に `[[protocol:items]]` などの行を置くと、manual.json の protocol（パターン + 個別調整）から表を作って差し替える

export interface ProtocolItem {
  no: number;
  name: string;
  condition: string;
  exclusion: string;
  /** 簡素報告方式で事後報告が必要か（全件報告方式ではすべて必要） */
  report: boolean;
  /** 報告書のチェック欄に出す短い名前 */
  short: string;
}

export const PROTOCOL_ITEMS: ProtocolItem[] = [
  { no: 1, short: "銘柄変更", name: "成分名が同一の銘柄変更", condition: "先発品同士・後発品同士の変更を含む。<br>例：A錠10mg → B錠10mg（同一成分）", exclusion: "適応・用法用量が異なる銘柄への変更は不可。後発品→先発品は患者負担（選定療養）を説明", report: false },
  { no: 2, short: "剤形変更", name: "内服薬の剤形変更", condition: "用法・用量が変わらない類似剤形の範囲に限る。<br>①錠剤・カプセル剤・OD 錠・丸剤 ②散剤・顆粒剤・細粒剤・ドライシロップ（固形） ③液剤・シロップ剤", exclusion: "外用剤の剤形・基剤の変更（軟膏⇔クリーム、冷⇔温湿布）は不可", report: false },
  { no: 3, short: "規格変更", name: "別規格製剤への規格変更", condition: "合計投与量が変わらない場合。<br>例：5mg錠 1回2錠 → 10mg錠 1回1錠（逆も可）", exclusion: "生物学的同等性が保たれない製剤は不可", report: false },
  { no: 4, short: "外用剤の包装・規格", name: "外用剤の包装・規格変更", condition: "処方総量が変わらない場合。<br>例：テープ 7枚入×5袋 → 5枚入×7袋、軟膏 5g×2本 → 10g×1本", exclusion: "剤形変更は不可", report: false },
  { no: 5, short: "半割・粉砕・混合", name: "半割・粉砕・混合（またはその逆）", condition: "服用困難・アドヒアランス向上を目的とし、安定性に問題がない場合", exclusion: "抗悪性腫瘍剤、催奇形性のある薬剤、徐放性製剤・腸溶性製剤は不可", report: true },
  { no: 6, short: "一包化", name: "一包化", condition: "患者の希望、またはアドヒアランス不良・手指の障害等で一包化が望ましい場合", exclusion: "「一包化不可」のコメントがある場合、吸湿性等で不適な薬剤は除く。一包化加算等の患者負担を説明", report: true },
  { no: 7, short: "残薬調整（日数短縮）", name: "残薬調整による投与日数の短縮", condition: "継続処方薬に残薬がある場合。外用剤の本数の減少を含む。<br>残薬は実物確認を原則とする", exclusion: "日数の延長・処方の削除は不可。「保険医療機関へ疑義照会した上で調剤」に✓がある場合は照会。残薬の理由を服薬情報提供書で伝える", report: true },
  { no: 8, short: "週1回製剤等の日数適正化", name: "週1回・月1回・隔日投与製剤の日数適正化", condition: "連日投与の薬剤と同一日数で処方され、処方間違いが明確な場合。<br>例：週1回製剤 28日分 → 4日分", exclusion: "抗悪性腫瘍剤、メトトレキサート製剤は不可", report: true },
  { no: 9, short: "外用剤の用法追記", name: "外用剤の用法（部位・回数・タイミング）の追記", condition: "処方医の口頭指示が薬歴・患者面談で明確な場合", exclusion: "用法の変更は不可（追記のみ）", report: true },
  { no: 10, short: "用法の補完", name: "用法の補完・適正化", condition: "添付文書で用法が定められた薬剤（漢方薬の食前・食間、ビスホスホネート製剤の起床時など）の用法を添付文書どおりにする", exclusion: "初回は疑義照会し、2 回目以降の同内容を対象とする", report: true },
  { no: 11, short: "配合剤⇔単剤", name: "配合剤と単剤の組み合わせの相互変更", condition: "同一成分・同一含量で、服用歴がある場合", exclusion: "内服薬に限る", report: true },
  { no: 12, short: "次回受診日までの日数調整", name: "次回受診日に合わせた日数の調整", condition: "継続処方薬で、次回受診日までの日数に過不足がある場合", exclusion: "向精神薬の延長は不可。新規・臨時薬は不可", report: true },
];

export interface ProtocolExclusion {
  id: string;
  label: string;
}

export const PROTOCOL_EXCLUSIONS: ProtocolExclusion[] = [
  { id: "narcotic", label: "麻薬" },
  { id: "stimulant", label: "覚醒剤原料" },
  { id: "antineoplastic", label: "抗悪性腫瘍剤（内服抗がん剤を含む）" },
  { id: "immunosuppressant", label: "免疫抑制剤" },
  { id: "antiepileptic", label: "抗てんかん薬" },
  { id: "biologic", label: "生物学的製剤" },
  { id: "mtx-warfarin", label: "メトトレキサート製剤（リウマチ用を含む）・ワルファリン（規格変更）" },
  { id: "psychotropic-extend", label: "向精神薬の投与日数の延長（短縮は可）" },
];

export type ProtocolPatternId = "basic" | "standard" | "extended";

export interface ProtocolPattern {
  id: ProtocolPatternId;
  /** 例: 「A 基本型」 */
  label: string;
  summary: string;
  /** 向いている相手・状況 */
  suitedFor: string;
  items: number[];
  exclusions: string[];
}

export const PROTOCOL_PATTERNS: ProtocolPattern[] = [
  {
    id: "basic",
    label: "A 基本型",
    summary: "銘柄・剤形・規格・包装の形式的な変更だけを簡素化する。処方内容（量・日数・用法）は変えない",
    suitedFor: "初めてプロトコルを結ぶ医療機関、まず試行したい場合",
    items: [1, 2, 3, 4],
    exclusions: ["narcotic", "stimulant", "antineoplastic"],
  },
  {
    id: "standard",
    label: "B 標準型",
    summary: "基本型に、半割・粉砕、一包化、残薬調整、週1回製剤等の日数適正化、外用剤の用法追記を加える（公開プロトコルの大半が採用する範囲）",
    suitedFor: "門前の診療所・病院で一般的な範囲。残薬・アドヒアランス対策を進めたい場合",
    items: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    exclusions: ["narcotic", "stimulant", "antineoplastic", "immunosuppressant"],
  },
  {
    id: "extended",
    label: "C 拡張型",
    summary: "標準型に、用法の補完、配合剤⇔単剤、次回受診日までの日数調整を加える。対象外医薬品も広げて安全側に寄せる",
    suitedFor: "高齢・多剤併用の患者が多い内科、在宅患者を多く応需する場合。運用実績ができてからの拡大",
    items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    exclusions: ["narcotic", "stimulant", "antineoplastic", "immunosuppressant", "antiepileptic", "biologic", "mtx-warfarin", "psychotropic-extend"],
  },
];

export type ReportPolicy = "simple" | "all";

export const REPORT_POLICIES: { id: ReportPolicy; label: string; summary: string }[] = [
  { id: "simple", label: "簡素報告", summary: "銘柄・剤形・規格・包装の変更（項目 1〜4）は報告不要、それ以外は報告する" },
  { id: "all", label: "全件報告", summary: "プロトコルによる変更はすべて処方修正報告書で報告する" },
];

/** 取り決めの変更（版ごと）。初版は pattern を必ず持つ */
export interface ProtocolChange {
  /** パターンの指定・変更 */
  pattern?: ProtocolPatternId;
  report?: ReportPolicy;
  /** 足す / 外す項目番号 */
  addItems?: number[];
  removeItems?: number[];
  /** 足す / 外す対象外医薬品の ID */
  addExclusions?: string[];
  removeExclusions?: string[];
  /** 項目 13「その他（個別に合意した項目）」の内容。空文字で取り消し */
  otherItem?: string;
}

/** 署名した人 */
export interface ProtocolSigners {
  /** 医療機関側（甲）の署名者 */
  hospital?: string;
  /** 薬局側（乙）の署名者 */
  pharmacy?: string;
}

/** 取り決めの 1 つの版。適用開始日と署名を持つ */
export interface ProtocolRevision extends ProtocolChange {
  /** 版（例: 1.0, 1.1） */
  version: string;
  /** 適用開始日 YYYY-MM-DD */
  effectiveFrom: string;
  /** 改定の理由・補足 */
  note?: string;
  /** 両者の署名がそろった日 YYYY-MM-DD。無ければ署名待ち */
  signedOn?: string;
  signers?: ProtocolSigners;
}

/** manual.json の protocol: 医療機関ごとの取り決め（版の履歴） */
export interface ProtocolSpec {
  revisions: ProtocolRevision[];
}

export interface ResolvedItem extends ProtocolItem {
  needsReport: boolean;
  /** この項目が加わった版と適用開始日 */
  sinceVersion: string;
  since: string;
  /** 加わった版が署名待ち */
  pending: boolean;
}

export interface ResolvedExclusion extends ProtocolExclusion {
  sinceVersion: string;
  since: string;
  pending: boolean;
}

export interface RevisionSummary {
  revision: ProtocolRevision;
  /** 変更内容の文（自動生成 + note） */
  changes: string[];
  pending: boolean;
}

export interface ResolvedProtocol {
  pattern: ProtocolPattern;
  report: ReportPolicy;
  items: ResolvedItem[];
  exclusions: ResolvedExclusion[];
  history: RevisionSummary[];
  /** 最新の版（無ければ undefined） */
  latest?: RevisionSummary;
}

export function isProtocolSpec(value: unknown): value is ProtocolSpec {
  return !!value && typeof value === "object" && Array.isArray((value as ProtocolSpec).revisions);
}

function sortedRevisions(spec: ProtocolSpec): ProtocolRevision[] {
  return [...spec.revisions].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom) || a.version.localeCompare(b.version, undefined, { numeric: true }));
}

function itemName(no: number): string {
  return PROTOCOL_ITEMS.find((i) => i.no === no)?.name ?? `項目 ${no}`;
}

function exclusionName(id: string): string {
  return PROTOCOL_EXCLUSIONS.find((e) => e.id === id)?.label ?? id;
}

/**
 * 版を適用開始日の順に重ねて、採用項目・対象外医薬品・報告要否と、項目ごとの適用開始日を決める。
 * asOf（YYYY-MM-DD）を渡すと、その日までに適用開始した版だけを重ねる（その時点の取り決め）
 */
export function resolveProtocol(spec: ProtocolSpec, asOf?: string): ResolvedProtocol {
  const revisions = sortedRevisions(spec).filter((r) => !asOf || r.effectiveFrom <= asOf);
  let pattern = PROTOCOL_PATTERNS[1];
  let report: ReportPolicy = "simple";
  let otherItem = "";
  const items = new Map<number, { since: string; sinceVersion: string; pending: boolean }>();
  const exclusions = new Map<string, { since: string; sinceVersion: string; pending: boolean }>();
  let other: { since: string; sinceVersion: string; pending: boolean } | undefined;
  const history: RevisionSummary[] = [];

  for (const rev of revisions) {
    const mark = { since: rev.effectiveFrom, sinceVersion: rev.version, pending: !rev.signedOn };
    const changes: string[] = [];
    const before = new Set(items.keys());
    const beforeEx = new Set(exclusions.keys());
    if (rev.pattern) {
      const next = PROTOCOL_PATTERNS.find((p) => p.id === rev.pattern);
      if (next) {
        if (history.length > 0 && next.id !== pattern.id) {
          changes.push(`パターンを ${next.label} に変更`);
        } else if (history.length === 0) {
          changes.push(`${next.label}で締結`);
        }
        pattern = next;
        for (const no of next.items) {
          if (!items.has(no)) {
            items.set(no, mark);
          }
        }
        for (const id of next.exclusions) {
          if (!exclusions.has(id)) {
            exclusions.set(id, mark);
          }
        }
      }
    }
    if (rev.report && rev.report !== report) {
      changes.push(`報告方式を${REPORT_POLICIES.find((p) => p.id === rev.report)?.label}に変更`);
      report = rev.report;
    } else if (rev.report && history.length === 0) {
      changes.push(`報告方式は${REPORT_POLICIES.find((p) => p.id === rev.report)?.label}`);
    }
    for (const no of rev.addItems ?? []) {
      if (!items.has(no)) {
        items.set(no, mark);
      }
    }
    for (const no of rev.removeItems ?? []) {
      items.delete(no);
    }
    for (const id of rev.addExclusions ?? []) {
      if (!exclusions.has(id)) {
        exclusions.set(id, mark);
      }
    }
    for (const id of rev.removeExclusions ?? []) {
      exclusions.delete(id);
    }
    if (rev.otherItem !== undefined) {
      if (rev.otherItem.trim() && rev.otherItem.trim() !== otherItem) {
        changes.push(`個別合意項目を${otherItem ? "変更" : "追加"}：${rev.otherItem.trim()}`);
        other = mark;
      } else if (!rev.otherItem.trim() && otherItem) {
        changes.push("個別合意項目を削除");
        other = undefined;
      }
      otherItem = rev.otherItem.trim();
    }
    if (history.length > 0) {
      const added = [...items.keys()].filter((no) => !before.has(no)).sort((a, b) => a - b);
      const removed = [...before].filter((no) => !items.has(no)).sort((a, b) => a - b);
      const addedEx = [...exclusions.keys()].filter((id) => !beforeEx.has(id));
      const removedEx = [...beforeEx].filter((id) => !exclusions.has(id));
      if (added.length) changes.push(`項目を追加：${added.map(itemName).join("、")}`);
      if (removed.length) changes.push(`項目を削除：${removed.map(itemName).join("、")}`);
      if (addedEx.length) changes.push(`対象外に追加：${addedEx.map(exclusionName).join("、")}`);
      if (removedEx.length) changes.push(`対象外から削除：${removedEx.map(exclusionName).join("、")}`);
    }
    if (rev.note?.trim()) {
      changes.push(rev.note.trim());
    }
    history.push({ revision: rev, changes, pending: !rev.signedOn });
  }

  const resolvedItems: ResolvedItem[] = PROTOCOL_ITEMS.filter((item) => items.has(item.no)).map((item) => ({
    ...item,
    ...items.get(item.no)!,
    needsReport: report === "all" || item.report,
  }));
  if (otherItem && other) {
    resolvedItems.push({ no: 13, short: "その他", name: "その他（個別に合意した項目）", condition: otherItem, exclusion: "", report: true, needsReport: true, ...other });
  }
  return {
    pattern,
    report,
    items: resolvedItems,
    exclusions: PROTOCOL_EXCLUSIONS.filter((e) => exclusions.has(e.id)).map((e) => ({ ...e, ...exclusions.get(e.id)! })),
    history,
    latest: history[history.length - 1],
  };
}

/** 取り決めの確認: 署名前に適用開始日を迎えた版、版番号の重複、初版にパターンが無い */
export function protocolWarnings(spec: ProtocolSpec, today: string): string[] {
  const warnings: string[] = [];
  const revisions = sortedRevisions(spec);
  if (revisions.length === 0) {
    warnings.push("protocol.revisions: 版がありません");
    return warnings;
  }
  if (!revisions[0].pattern) {
    warnings.push(`protocol: 初版（${revisions[0].version}）に pattern がありません（標準型として扱います）`);
  }
  const seen = new Set<string>();
  for (const rev of revisions) {
    if (seen.has(rev.version)) {
      warnings.push(`protocol: 版 ${rev.version} が重複しています`);
    }
    seen.add(rev.version);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rev.effectiveFrom)) {
      warnings.push(`protocol: 版 ${rev.version} の適用開始日が YYYY-MM-DD ではありません`);
    }
    if (!rev.signedOn && rev.effectiveFrom <= today) {
      warnings.push(`protocol: 版 ${rev.version} は適用開始日（${rev.effectiveFrom}）を過ぎていますが、署名日がありません`);
    }
    if (rev.signedOn && rev.signedOn > rev.effectiveFrom) {
      warnings.push(`protocol: 版 ${rev.version} は署名日（${rev.signedOn}）が適用開始日（${rev.effectiveFrom}）より後です`);
    }
  }
  return warnings;
}

/** 新しい取り決め（初版）の雛形 */
export function newProtocolSpec(pattern: ProtocolPatternId, report: ReportPolicy, effectiveFrom: string): ProtocolSpec {
  return { revisions: [{ version: "1.0", effectiveFrom, pattern, report }] };
}

const BLOCK_PATTERN = /^[ \t]*\[\[protocol:([a-z-]+)\]\][ \t]*$/gm;

/** 日付 YYYY-MM-DD → 2027年1月4日 */
export function formatJpDate(date: string | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? "");
  return m ? `${m[1]}年${Number(m[2])}月${Number(m[3])}日` : "　　　年　　月　　日";
}

/** 表の狭い列用: 2027/1/4 */
function formatShortDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${m[1]}/${Number(m[2])}/${Number(m[3])}` : date;
}

function sinceCell(x: { since: string; sinceVersion: string; pending: boolean }): string {
  return `${formatShortDate(x.since)}<br>版${x.sinceVersion}${x.pending ? "<br>署名待ち" : ""}`;
}

/**
 * 原稿の `[[protocol:…]]` 行を Markdown の表・文に置き換える。
 * spec が無いとき（取り決め未設定）は全項目を「採用 □」の協議用の表にする。
 *
 * - `[[protocol:summary]]`          現在のパターン・報告方式・版
 * - `[[protocol:exclusions]]`       対象外医薬品の表（適用開始日つき）
 * - `[[protocol:items]]`            対象項目の表（No. / 項目 / 条件 / 除外 / 報告 / 適用開始）
 * - `[[protocol:report-checklist]]` 処方修正報告書の該当項目チェック欄（採用項目だけ）
 * - `[[protocol:report-rule]]`      報告が必要な項目の 1 文
 * - `[[protocol:history]]`          改定履歴（版 / 適用開始日 / 内容 / 署名日 / 署名者 / 状態）
 * - `[[protocol:latest-changes]]`   最新版の変更内容（改定確認書用）
 * - `[[protocol:signature]]`        署名欄（自署。最新版の版番号と適用開始日入り）
 */
export function applyProtocolBlocks(markdown: string, spec: ProtocolSpec | undefined): string {
  if (!markdown.includes("[[protocol:")) {
    return markdown;
  }
  const resolved = spec && spec.revisions.length > 0 ? resolveProtocol(spec) : undefined;
  return markdown.replace(BLOCK_PATTERN, (line, name: string) => {
    const block = renderBlock(name, resolved);
    // 原稿の行番号（エディタのスクロール同期）をずらさないよう、HTML にして 1 行に収める
    return block === undefined ? line : renderMarkdown(block).replace(/\r?\n/g, "");
  });
}

function renderBlock(name: string, resolved: ResolvedProtocol | undefined): string | undefined {
  {
    switch (name) {
      case "summary":
        return summaryBlock(resolved);
      case "exclusions":
        return exclusionsBlock(resolved);
      case "items":
        return itemsBlock(resolved);
      case "report-checklist":
        return reportChecklistBlock(resolved);
      case "report-rule":
        return reportRuleBlock(resolved);
      case "history":
        return historyBlock(resolved);
      case "latest-changes":
        return latestChangesBlock(resolved);
      case "signature":
        return signatureBlock(resolved);
      default:
        return undefined;
    }
  }
}

function summaryBlock(resolved: ResolvedProtocol | undefined): string {
  if (!resolved) {
    return "> 採用する項目は協議のうえ「採用」欄に〇を付けて決める。";
  }
  const policy = REPORT_POLICIES.find((p) => p.id === resolved.report);
  const latest = resolved.latest?.revision;
  const state = resolved.latest?.pending ? "（署名待ち）" : "";
  return `> **パターン：${resolved.pattern.label}**（${resolved.pattern.summary}）<br>**報告方式：${policy?.label}**（${policy?.summary}）<br>**現行の版：${latest?.version ?? ""}**（${formatJpDate(latest?.effectiveFrom)}適用${state}）`;
}

function exclusionsBlock(resolved: ResolvedProtocol | undefined): string {
  if (!resolved) {
    const rows = PROTOCOL_EXCLUSIONS.map((e, i) => `| ${i < 3 ? "〇" : "□"} | ${e.label} |`);
    return ["| 対象外 | 医薬品・処方 |", "|:-:|---|", ...rows, "| □ | その他：{{対象外その他:20}} |"].join("\n");
  }
  const rows = resolved.exclusions.map((e) => `| ${e.label} | ${sinceCell(e)} |`);
  return ["| 対象外の医薬品・処方 | 適用開始 |", "|---|:-:|", ...rows].join("\n");
}

function itemsBlock(resolved: ResolvedProtocol | undefined): string {
  if (!resolved) {
    const head = ["| No. | 採用 | 簡素化する変更の項目 | 条件・例 | 除外・注意 | 報告 |", "|:-:|:-:|---|---|---|:-:|"];
    const rows = PROTOCOL_ITEMS.map((item) => `| ${item.no} | □ | ${item.name} | ${item.condition} | ${item.exclusion} | ${item.report ? "〇" : "－"} |`);
    rows.push("| 13 | □ | その他（個別に合意した項目） | {{個別合意項目:24}} | | 〇 |");
    return [...head, ...rows].join("\n");
  }
  const head = ["| No. | 簡素化する変更の項目 | 条件・例 | 除外・注意 | 報告 | 適用開始 |", "|:-:|---|---|---|:-:|:-:|"];
  const rows = resolved.items.map((item, i) => `| ${i + 1} | ${item.name} | ${item.condition} | ${item.exclusion} | ${item.needsReport ? "〇" : "－"} | ${sinceCell(item)} |`);
  return [...head, ...rows].join("\n");
}

function reportChecklistBlock(resolved: ResolvedProtocol | undefined): string {
  const labels = resolved
    ? resolved.items.map((item, i) => `□ ${i + 1} ${item.short}`)
    : [...PROTOCOL_ITEMS.map((item) => `□ ${item.no} ${item.short}`), "□ 13 その他（　　　　）"];
  const rows: string[] = ["| | | | |", "|---|---|---|---|"];
  for (let i = 0; i < labels.length; i += 4) {
    const cells = labels.slice(i, i + 4);
    while (cells.length < 4) {
      cells.push("");
    }
    rows.push(`| ${cells.join(" | ")} |`);
  }
  return rows.join("\n");
}

function reportRuleBlock(resolved: ResolvedProtocol | undefined): string {
  if (!resolved) {
    return "報告が必要な項目は、別紙の「報告」欄が〇の項目とする。";
  }
  const numbered = resolved.items.map((item, i) => ({ item, n: i + 1 }));
  const needs = numbered.filter(({ item }) => item.needsReport);
  const no = numbered.filter(({ item }) => !item.needsReport);
  if (no.length === 0) {
    return "本プロトコルによる変更は、**すべて**処方修正報告書で報告する。";
  }
  return `報告が必要な項目は **No. ${needs.map((x) => x.n).join("・") || "なし"}**。No. ${no.map((x) => x.n).join("・")} は報告不要（薬歴に記録する）。`;
}

function historyBlock(resolved: ResolvedProtocol | undefined): string {
  const head = ["| 版 | 適用開始日 | 内容 | 署名日 | 署名者（甲／乙） | 状態 |", "|:-:|:-:|---|:-:|---|:-:|"];
  if (!resolved) {
    return [...head, "| 1.0 | 　　年　月　日 | 初版 | 　　年　月　日 | | |"].join("\n");
  }
  const rows = resolved.history.map(({ revision: r, changes, pending }) => {
    const signers = [r.signers?.hospital, r.signers?.pharmacy].map((x) => x || "　　").join(" ／ ");
    return `| ${r.version} | ${formatJpDate(r.effectiveFrom)} | ${changes.join("<br>") || "－"} | ${r.signedOn ? formatJpDate(r.signedOn) : "－"} | ${signers} | ${pending ? "**署名待ち**" : "締結済"} |`;
  });
  return [...head, ...rows].join("\n");
}

function latestChangesBlock(resolved: ResolvedProtocol | undefined): string {
  const latest = resolved?.latest;
  if (!latest) {
    return "- （改定内容）";
  }
  const r = latest.revision;
  return [`**改定後の版：${r.version}**　**適用開始日：${formatJpDate(r.effectiveFrom)}**`, "", ...latest.changes.map((c) => `- ${c}`)].join("\n");
}

function signatureBlock(resolved: ResolvedProtocol | undefined): string {
  const r = resolved?.latest?.revision;
  const caption = r ? `対象の版：${r.version}（${formatJpDate(r.effectiveFrom)}適用）` : "対象の版：";
  const line = "<span class=\"fill-blank\" style=\"min-width:14em\"></span>";
  return [
    `<p class="form-right">${caption}</p>`,
    "",
    "| | 甲（医療機関） | 乙（保険薬局） |",
    "|---|---|---|",
    "| 名称 | {{医療機関名:14}} | {{薬局名:14}} |",
    "| 職名 | {{医療機関代表者職名:10}} | {{薬局署名者職名:10}} |",
    `| 署名（自署） | <br>${line} | <br>${line} |`,
    "| 署名日 | 　　　年　　月　　日 | 　　　年　　月　　日 |",
  ].join("\n");
}
