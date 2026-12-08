// アプリに組み込む定型書式（リポジトリの templates/**/*.md）。ビルド時に文字列として取り込む
import { parseTemplate, type FormTemplate } from "./core/templates";

const sources = import.meta.glob("../templates/**/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/** 組み込みの定型書式（README.md は除く） */
export function builtinTemplates(): FormTemplate[] {
  return Object.entries(sources)
    .filter(([path]) => !/\/README\.md$/i.test(path))
    .map(([path, text]) => parseTemplate(path.replace(/^\.\.\/templates\//, ""), text, "builtin"));
}
