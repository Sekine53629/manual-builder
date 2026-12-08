import { describe, expect, it } from "vitest";
import { groupTemplates, instantiateTemplate, parseTemplate, safeFileName, toTemplateText } from "../src/core/templates";
import { parseFrontMatter } from "../src/core/markdown";
import { builtinTemplates } from "../src/builtin-templates";

const TEXT = "---\ntitle: 処方修正報告書\ncategory: 疑義照会プロトコル\ndescription: 事後報告\ntemplateVersion: 1.0\n---\n\n{{医療機関名}} 御中\n";

describe("定型書式", () => {
  it("front matter から分類・説明・版・差し込み項目を読む", () => {
    const t = parseTemplate("gigi/03.md", TEXT, "builtin");
    expect(t).toMatchObject({ key: "builtin:gigi/03.md", title: "処方修正報告書", category: "疑義照会プロトコル", description: "事後報告", version: "1.0", variables: ["医療機関名"] });
  });

  it("分類が無ければフォルダ名、タイトルが無ければ見出しかファイル名", () => {
    expect(parseTemplate("報告/a.md", "# 見出し\n", "user")).toMatchObject({ category: "報告", title: "見出し" });
    expect(parseTemplate("b.md", "本文\n", "user")).toMatchObject({ category: "その他", title: "b" });
  });

  it("章に複製すると管理用キーを外し、複製元を残す", () => {
    const t = parseTemplate("gigi/03.md", TEXT, "builtin");
    const chapter = instantiateTemplate(t);
    const { frontMatter, body } = parseFrontMatter(chapter);
    expect(frontMatter).toEqual({ title: "処方修正報告書", template: "builtin:gigi/03.md@1.0" });
    expect(body).toContain("{{医療機関名}} 御中");
    expect(parseFrontMatter(instantiateTemplate(t, "別名")).frontMatter.title).toBe("別名");
  });

  it("章を書式にすると複製元を外し、分類などを入れ直す", () => {
    const chapter = instantiateTemplate(parseTemplate("gigi/03.md", TEXT, "builtin"));
    const text = toTemplateText(chapter, { category: "くるむ薬局", description: "改変版", version: "2.0" });
    const t = parseTemplate("くるむ薬局/03.md", text, "user");
    expect(t).toMatchObject({ category: "くるむ薬局", description: "改変版", version: "2.0", title: "処方修正報告書" });
    expect(text).not.toContain("template:");
  });

  it("front matter の無い原稿は見出しをタイトルにする", () => {
    expect(parseFrontMatter(toTemplateText("# 手順\n本文", { category: "x" })).frontMatter).toEqual({ title: "手順", category: "x" });
  });

  it("分類ごとにまとめる", () => {
    const groups = groupTemplates([parseTemplate("b/2.md", "", "user"), parseTemplate("a/1.md", "", "user"), parseTemplate("b/1.md", "", "user")]);
    expect([...groups.keys()]).toEqual(["a", "b"]);
    expect(groups.get("b")?.map((t) => t.path)).toEqual(["b/1.md", "b/2.md"]);
  });

  it("ファイル名に使えない文字を除く", () => {
    expect(safeFileName('合意書: "案"/v1 .md')).toBe("合意書-案v1-.md");
  });

  it("組み込みの疑義照会プロトコル書式が 6 つある", () => {
    const list = builtinTemplates().filter((t) => t.category === "疑義照会プロトコル");
    expect(list.map((t) => t.path)).toEqual([
      "gigi-protocol/01-agreement.md",
      "gigi-protocol/02-protocol-items.md",
      "gigi-protocol/03-change-report.md",
      "gigi-protocol/04-tracing-report.md",
      "gigi-protocol/05-pharmacy-procedure.md",
      "gigi-protocol/06-amendment.md",
    ]);
    expect(list.every((t) => t.version !== "" && t.variables.includes("医療機関名"))).toBe(true);
  });
});
