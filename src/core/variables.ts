// 差し込み項目 `{{名前}}`。manual.json の variables（と組み込みの title / version など）で置き換える。
// 値が無い項目は記入欄（下線の空欄）になるので、定型書式を「手書きで埋める様式」としても印刷できる
import { escapeHtml } from "./html";
import type { Manual } from "./types";

/**
 * `{{名前}}` / `{{名前:空欄の幅}}`（`{{名前|幅}}` も可。表の中では | が列の区切りになるので : を使う）。
 * 名前は空白・波括弧・| ・: を含まない
 */
const VARIABLE_PATTERN = /\{\{\s*([^{}\s|:]+)\s*(?:[:|]\s*(\d{1,2}))?\s*\}\}/g;

/** 記入欄（空欄）の span に付けるクラス */
export const FILL_BLANK_CLASS = "fill-blank";

/** 原稿の中の差し込み項目名を出てくる順に（重複なし）返す */
export function listVariables(markdown: string): string[] {
  const names = new Set<string>();
  for (const match of markdown.matchAll(VARIABLE_PATTERN)) {
    names.add(match[1]);
  }
  return [...names];
}

/** manual.json の値に、マニュアル情報由来の組み込み項目を足した差し込み表 */
export function variablesForManual(manual: Pick<Manual, "title" | "subtitle" | "author" | "version" | "revisedOn" | "variables">): Record<string, string> {
  return {
    title: manual.title,
    subtitle: manual.subtitle,
    author: manual.author,
    version: manual.version,
    revisedOn: manual.revisedOn,
    ...manual.variables,
  };
}

/**
 * `{{名前}}` を値に置き換える。値は HTML エスケープし、改行は空白にする（行番号をずらさないため）。
 * 値が無い・空の項目は記入欄 `<span class="fill-blank">` にする（`{{名前:12}}` で幅を全角 12 文字分に）。
 * コード（`…` とフェンス）の中は置き換えない。
 */
export function applyVariables(markdown: string, values: Record<string, string | undefined>): string {
  return splitCode(markdown)
    .map(({ text, code }) =>
      code
        ? text
        : text.replace(VARIABLE_PATTERN, (_m, name: string, width?: string) => {
            const value = values[name];
            if (value !== undefined && value.trim() !== "") {
              return escapeHtml(value.replace(/\r?\n/g, " "));
            }
            const em = width ? Number(width) : 8;
            return `<span class="${FILL_BLANK_CLASS}" style="min-width:${em}em" title="${escapeHtml(name)}"></span>`;
          }),
    )
    .join("");
}

/** 見出し・目次などのプレーンテキスト用。値が無い項目は「＿＿＿＿」にする */
export function substituteText(text: string, values: Record<string, string | undefined>): string {
  return text.replace(VARIABLE_PATTERN, (_m, name: string) => {
    const value = values[name];
    return value !== undefined && value.trim() !== "" ? value.replace(/\r?\n/g, " ") : "＿＿＿＿";
  });
}

/** コードフェンス・インラインコードとそれ以外に分ける */
function splitCode(markdown: string): { text: string; code: boolean }[] {
  const parts: { text: string; code: boolean }[] = [];
  const pattern = /(^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\2[ \t]*$)|(`+)[^`\n]*?\3/gm;
  let last = 0;
  for (const match of markdown.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) {
      parts.push({ text: markdown.slice(last, index), code: false });
    }
    parts.push({ text: match[0], code: true });
    last = index + match[0].length;
  }
  if (last < markdown.length) {
    parts.push({ text: markdown.slice(last), code: false });
  }
  return parts;
}

/**
 * 「名前=値」を 1 行 1 項目で書いたテキスト ⇔ 差し込み表。
 * 空行と # で始まる行は無視する。値の中の = はそのまま残る
 */
export function parseVariableLines(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eq = line.indexOf("=");
    const name = (eq < 0 ? line : line.slice(0, eq)).trim();
    if (name && !/[\s{}|:]/.test(name)) {
      values[name] = eq < 0 ? "" : line.slice(eq + 1).trim();
    }
  }
  return values;
}

export function formatVariableLines(values: Record<string, string> | undefined): string {
  return Object.entries(values ?? {})
    .map(([name, value]) => `${name}=${value}`)
    .join("\n");
}
