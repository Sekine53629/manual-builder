import { describe, expect, it } from "vitest";
import { applyProtocolBlocks, protocolWarnings, resolveProtocol, type ProtocolSpec } from "../src/core/protocol";
import { assembleManual, type Manifest } from "../src/core/project";
import { renderChapter } from "../src/core/manual";
import { memoryFiles } from "./fixtures";

const SPEC: ProtocolSpec = {
  revisions: [
    { version: "1.0", effectiveFrom: "2027-01-04", pattern: "standard", report: "simple", signedOn: "2026-12-20", signers: { hospital: "院長 甲", pharmacy: "開設者 乙" } },
    { version: "1.1", effectiveFrom: "2027-07-01", addItems: [10, 12], removeItems: [4], addExclusions: ["psychotropic-extend"], note: "半年の見直し" },
  ],
};

describe("プロトコルの取り決め", () => {
  it("パターンと改定を重ね、項目ごとの適用開始日と署名待ちを持つ", () => {
    const r = resolveProtocol(SPEC);
    expect(r.pattern.id).toBe("standard");
    expect(r.items.map((i) => i.no)).toEqual([1, 2, 3, 5, 6, 7, 8, 9, 10, 12]);
    const item10 = r.items.find((i) => i.no === 10)!;
    expect(item10).toMatchObject({ since: "2027-07-01", sinceVersion: "1.1", pending: true, needsReport: true });
    expect(r.items.find((i) => i.no === 1)).toMatchObject({ since: "2027-01-04", pending: false, needsReport: false });
    expect(r.exclusions.find((e) => e.id === "psychotropic-extend")?.since).toBe("2027-07-01");
    expect(r.history[1].changes).toEqual([
      "項目を追加：用法の補完・適正化、次回受診日に合わせた日数の調整",
      "項目を削除：外用剤の包装・規格変更",
      "対象外に追加：向精神薬の投与日数の延長（短縮は可）",
      "半年の見直し",
    ]);
    expect(r.latest?.revision.version).toBe("1.1");
  });

  it("asOf でその日時点の取り決めになる", () => {
    const r = resolveProtocol(SPEC, "2027-03-01");
    expect(r.items.map((i) => i.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(r.latest?.revision.version).toBe("1.0");
  });

  it("全件報告ならすべて報告、パターン変更で項目が加わる", () => {
    const r = resolveProtocol({ revisions: [
      { version: "1.0", effectiveFrom: "2027-01-01", pattern: "basic", report: "all" },
      { version: "2.0", effectiveFrom: "2027-04-01", pattern: "extended" },
    ] });
    expect(r.items.every((i) => i.needsReport)).toBe(true);
    expect(r.items).toHaveLength(12);
    expect(r.history[1].changes[0]).toBe("パターンを C 拡張型 に変更");
  });

  it("署名前に適用開始日を過ぎた版・署名が遅い版・版の重複を警告する", () => {
    const w = protocolWarnings({ revisions: [
      { version: "1.0", effectiveFrom: "2027-01-04", pattern: "basic", signedOn: "2027-01-10" },
      { version: "1.0", effectiveFrom: "2027-02-01" },
    ] }, "2027-03-01");
    expect(w.some((x) => x.includes("署名日（2027-01-10）が適用開始日"))).toBe(true);
    expect(w.some((x) => x.includes("重複"))).toBe(true);
    expect(w.some((x) => x.includes("署名日がありません"))).toBe(true);
    expect(protocolWarnings(SPEC, "2026-12-25")).toEqual([]);
  });

  it("[[protocol:…]] を 1 行の HTML にして行数を変えない", () => {
    const md = "前\n[[protocol:items]]\n[[protocol:history]]\n[[protocol:signature]]\n後\n";
    const out = applyProtocolBlocks(md, SPEC);
    expect(out.split("\n")).toHaveLength(md.split("\n").length);
    expect(out).toContain("2027/7/1");
    expect(out).toContain("署名待ち");
    expect(out).toContain("院長 甲");
    expect(out).toContain("対象の版：1.1");
    expect(out).toContain("{{医療機関名:14}}");
  });

  it("取り決めが無ければ協議用（採用 □）の表にする", () => {
    const out = applyProtocolBlocks("[[protocol:items]]", undefined);
    expect(out).toContain("採用");
    expect(out).toContain("□");
    expect(out).toContain("{{個別合意項目:24}}");
  });

  it("manual.json の protocol で書式の章が描画される", async () => {
    const manifest: Manifest = { title: "t", variables: { 医療機関名: "サンプル医院" }, protocol: SPEC, chapters: [{ file: "chapters/a.md" }] };
    const files = memoryFiles({ "chapters/a.md": "# 別紙\n\n[[protocol:report-checklist]]\n\n[[protocol:signature]]\n" });
    const { manual, warnings } = await assembleManual(manifest, files);
    const html = renderChapter(manual.chapters[0], manual, 1).html;
    expect(html).toContain("□ 9 用法の補完");
    expect(html).toContain("サンプル医院");
    expect(warnings.filter((w) => w.startsWith("protocol"))).toHaveLength(SPEC.revisions[1].effectiveFrom <= new Date().toISOString().slice(0, 10) ? 1 : 0);
  });
});

describe("書式デザイン", () => {
  it("theme: document で body に theme-document が付く", async () => {
    const { buildManualHtml } = await import("../src/core/export");
    const manifest: Manifest = { title: "t", theme: "document", chapters: [{ file: "chapters/a.md" }] };
    const { manual } = await assembleManual(manifest, memoryFiles({ "chapters/a.md": "# 合意書\n\n本文\n" }));
    expect(buildManualHtml(manual, { css: "" }).html).toContain('<body class="plain theme-document">');
    manual.theme = undefined;
    expect(buildManualHtml(manual, { css: "" }).html).toContain('<body class="plain">');
  });
});
