// 定型書式（テンプレート）: 合意書・報告書のような繰り返し使う原稿（.md）を登録しておき、章として複製する。
// 組み込みの書式はリポジトリの templates/、利用者の書式は保存フォルダの _templates/ に置く
import { parseFrontMatter, stripBom } from "./markdown";
import { listVariables } from "./variables";

/** 保存フォルダ直下の、利用者の定型書式を置くフォルダ名（manual.json が無いのでプロジェクト一覧には出ない） */
export const USER_TEMPLATE_DIR = "_templates";

export type TemplateOrigin = "builtin" | "user";

export interface FormTemplate {
  /** 一意のキー。`builtin:<パス>` / `user:<パス>` */
  key: string;
  origin: TemplateOrigin;
  /** 書式フォルダ内の相対パス（例: gigi-protocol/01-agreement.md） */
  path: string;
  title: string;
  /** 分類（front matter の category。無ければ最初のフォルダ名、それも無ければ「その他」） */
  category: string;
  description: string;
  /** 書式の版（front matter の templateVersion） */
  version: string;
  /** 原稿で使っている差し込み項目 */
  variables: string[];
  text: string;
}

const DEFAULT_CATEGORY = "その他";

/** .md の定型書式を読み取る。front matter の title / category / description / templateVersion を使う */
export function parseTemplate(path: string, text: string, origin: TemplateOrigin): FormTemplate {
  const clean = stripBom(text);
  const { frontMatter, body } = parseFrontMatter(clean);
  const folder = path.includes("/") ? path.slice(0, path.lastIndexOf("/")).split("/").pop() : undefined;
  const heading = /^#\s+(.+?)\s*#*\s*$/m.exec(body)?.[1];
  const fileTitle = (path.split("/").pop() ?? path).replace(/\.(md|markdown)$/i, "");
  return {
    key: `${origin}:${path}`,
    origin,
    path,
    title: frontMatter.title || heading || fileTitle,
    category: frontMatter.category || folder || DEFAULT_CATEGORY,
    description: frontMatter.description ?? "",
    version: frontMatter.templateVersion ?? "",
    variables: listVariables(clean),
    text: clean,
  };
}

/** 分類 → 書式。分類は登場順、書式はパス順 */
export function groupTemplates(templates: FormTemplate[]): Map<string, FormTemplate[]> {
  const groups = new Map<string, FormTemplate[]>();
  for (const template of [...templates].sort((a, b) => a.path.localeCompare(b.path, "ja"))) {
    const list = groups.get(template.category) ?? [];
    list.push(template);
    groups.set(template.category, list);
  }
  return groups;
}

/** 書式の管理用キー（category / description / templateVersion）を front matter から外す */
const TEMPLATE_ONLY_KEYS = ["category", "description", "templateVersion"];

/**
 * 書式から章の原稿を作る。管理用キーを外し、title を指定されたものに替える（空なら書式の title のまま）。
 * 出典を残すため、front matter に template（書式のキーと版）を入れる
 */
export function instantiateTemplate(template: FormTemplate, title?: string): string {
  const match = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(template.text);
  const body = match ? template.text.slice(match[0].length) : template.text;
  const lines = (match ? match[1].split(/\r?\n/) : []).filter((line) => {
    const key = /^([A-Za-z_][\w-]*)\s*:/.exec(line)?.[1];
    return !key || (!TEMPLATE_ONLY_KEYS.includes(key) && key !== "template" && !(key === "title" && title));
  });
  if (title) {
    lines.unshift(`title: ${title}`);
  } else if (!lines.some((line) => /^title\s*:/.test(line))) {
    lines.unshift(`title: ${template.title}`);
  }
  lines.push(`template: ${template.key}${template.version ? `@${template.version}` : ""}`);
  return `---\n${lines.join("\n")}\n---\n${body.startsWith("\n") ? "" : "\n"}${body}`;
}

/**
 * 章の原稿を定型書式として保存する形にする。front matter の template（複製元）を外し、
 * category / description / templateVersion を入れ直す
 */
export function toTemplateText(markdown: string, meta: { category: string; description?: string; version?: string }): string {
  const text = stripBom(markdown);
  const match = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  const body = match ? text.slice(match[0].length) : text;
  const lines = (match ? match[1].split(/\r?\n/) : []).filter((line) => {
    const key = /^([A-Za-z_][\w-]*)\s*:/.exec(line)?.[1];
    return !key || (!TEMPLATE_ONLY_KEYS.includes(key) && key !== "template");
  });
  if (!lines.some((line) => /^title\s*:/.test(line))) {
    const heading = /^#\s+(.+?)\s*#*\s*$/m.exec(body)?.[1];
    if (heading) {
      lines.unshift(`title: ${heading}`);
    }
  }
  lines.push(`category: ${meta.category.trim() || DEFAULT_CATEGORY}`);
  if (meta.description?.trim()) {
    lines.push(`description: ${meta.description.trim()}`);
  }
  if (meta.version?.trim()) {
    lines.push(`templateVersion: ${meta.version.trim()}`);
  }
  return `---\n${lines.join("\n")}\n---\n${body.startsWith("\n") ? "" : "\n"}${body}`;
}

/** ファイル名に使えない文字を除く（日本語は残す） */
export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, "-").replace(/^\.+/, "").slice(0, 80);
}
