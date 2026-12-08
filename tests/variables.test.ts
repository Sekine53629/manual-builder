import { describe, expect, it } from "vitest";
import { applyVariables, formatVariableLines, listVariables, parseVariableLines, substituteText } from "../src/core/variables";
import { assembleManual, type Manifest } from "../src/core/project";
import { renderChapter } from "../src/core/manual";
import { memoryFiles } from "./fixtures";

describe("差し込み項目", () => {
  it("値のある項目は置き換え、HTML はエスケープする", () => {
    expect(applyVariables("宛先: {{医療機関名}} 御中", { 医療機関名: "A&B <病院>" })).toBe("宛先: A&amp;B &lt;病院&gt; 御中");
  });

  it("値が無い・空の項目は記入欄になり、:幅 で幅を変えられる", () => {
    const out = applyVariables("{{患者名}} / {{薬局名:12}} / {{空}}", { 空: " " });
    expect(out).toContain('<span class="fill-blank" style="min-width:8em" title="患者名"></span>');
    expect(out).toContain('style="min-width:12em" title="薬局名"');
    expect(out).toContain('title="空"');
  });

  it("コードの中は置き換えない", () => {
    const md = "`{{a}}` {{a}}\n\n```\n{{a}}\n```\n";
    expect(applyVariables(md, { a: "X" })).toBe("`{{a}}` X\n\n```\n{{a}}\n```\n");
  });

  it("値の改行は空白にして行番号をずらさない", () => {
    expect(applyVariables("{{a}}", { a: "1\n2" })).toBe("1 2");
  });

  it("項目名を重複なしで列挙する", () => {
    expect(listVariables("{{a}} {{ b:3 }} {{a}}")).toEqual(["a", "b"]);
  });

  it("見出し用は空欄を ＿＿＿＿ にする", () => {
    expect(substituteText("{{a}} と {{b}}", { a: "甲" })).toBe("甲 と ＿＿＿＿");
  });

  it("「名前=値」の行と相互に変換する", () => {
    const values = parseVariableLines("薬局名=くるむ薬局\n# メモ\n\n医療機関FAX=03-0000-0000\nURL=a=b\n空欄");
    expect(values).toEqual({ 薬局名: "くるむ薬局", 医療機関FAX: "03-0000-0000", URL: "a=b", 空欄: "" });
    expect(parseVariableLines(formatVariableLines(values))).toEqual(values);
  });

  it("manual.json の variables と組み込み項目で章を描画する", async () => {
    const manifest: Manifest = {
      title: "プロトコル",
      version: "1.2",
      variables: { 薬局名: "くるむ薬局" },
      chapters: [{ file: "chapters/a.md" }],
    };
    const files = memoryFiles({
      "chapters/a.md": "---\ntitle: {{薬局名}} 合意書\n---\n\n| 甲 | {{医療機関名:10}} |\n|---|---|\n| 乙 | {{薬局名}} |\n\n版 {{version}}\n",
    });
    const { manual } = await assembleManual(manifest, files);
    expect(manual.chapters[0].title).toBe("くるむ薬局 合意書");
    const html = renderChapter(manual.chapters[0], manual, 1).html;
    expect(html).toContain(">くるむ薬局 合意書</h1>");
    expect(html).toContain("<td>くるむ薬局</td>");
    expect(html).toContain('class="fill-blank"');
    expect(html).toContain("版 1.2");
  });
});
