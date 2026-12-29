import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { listV2Models } from "@/lib/v2-db";
import { INITIAL_ACCESSORY_MASTER } from "@/lib/model-master";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CRIMSON = "FFC80025";
const OBSIDIAN = "FF0F172A";
const WHITE = "FFFFFFFF";
const ZEBRA = "FFF8FAFC";
const BORDER_HEX = "FFCBD5E1";
const BW_BG = "FF0F172A";
const RW_BG = "FFFFE4E6";
const RW_TXT = "FF9F1239";

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: BORDER_HEX } },
  bottom: { style: "thin", color: { argb: BORDER_HEX } },
  left: { style: "thin", color: { argb: BORDER_HEX } },
  right: { style: "thin", color: { argb: BORDER_HEX } },
};

function styleHeader(ws: ExcelJS.Worksheet, height = 30) {
  const row = ws.getRow(1);
  row.height = height;
  row.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CRIMSON } };
    cell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: WHITE } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = thinBorder;
  });
}

export async function GET() {
  const { models: modelsMap } = await listV2Models();
  const models = Object.values(modelsMap).sort((a, b) => {
    if (a.segment !== b.segment) return a.segment.localeCompare(b.segment);
    return a.name.localeCompare(b.name);
  });
  const accessories = Object.values(INITIAL_ACCESSORY_MASTER).sort((a, b) => {
    const da = a.division || (a.id.startsWith("bw_") ? "BigWing" : "RedWing");
    const db = b.division || (b.id.startsWith("bw_") ? "BigWing" : "RedWing");
    if (da !== db) return da.localeCompare(db);
    if (a.kind !== b.kind) return a.kind === "std" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "Yash Honda BS Desk";
  wb.created = new Date();

  // ==================== SHEET 1: Models ====================
  const wsM = wb.addWorksheet("Models", {
    views: [{ state: "frozen", xSplit: 2, ySplit: 1, showGridLines: true }],
  });

  const modelCols: Array<{ header: string; key: string; width: number; num?: boolean; center?: boolean }> = [
    { header: "Code", key: "code", width: 14, center: true },
    { header: "Name", key: "name", width: 26 },
    { header: "Division", key: "division", width: 12, center: true },
    { header: "Group", key: "group", width: 14, center: true },
    { header: "CC", key: "cc", width: 10, center: true },
    { header: "Ex-Showroom", key: "exShowroom", width: 14, num: true },
    { header: "CSD Ex", key: "csdExShowroom", width: 12, num: true },
    { header: "RTO Ind", key: "rtoInd", width: 12, num: true },
    { header: "RTO Comp", key: "rtoComp", width: 12, num: true },
    { header: "RTO BH", key: "rtoBh", width: 11, num: true },
    { header: "Insurance", key: "insurance", width: 12, num: true },
    { header: "EW", key: "ew", width: 10, num: true },
    { header: "Std Acc", key: "std", width: 10, num: true },
    { header: "Opt Acc", key: "opt", width: 10, num: true },
    { header: "RSA", key: "rsa", width: 9, num: true },
    { header: "Serv Chg", key: "servCharges", width: 11, num: true },
    { header: "Helmets", key: "helmets", width: 10, num: true },
    { header: "Ceramic", key: "ceramic", width: 10, num: true },
    { header: "Hypo", key: "hypo", width: 9, num: true },
    { header: "On-Road Final", key: "onRoadPrice", width: 15, num: true },
    { header: "Waiting Days", key: "waitingPeriodDays", width: 13, center: true },
    { header: "Colors", key: "colors", width: 34 },
    { header: "Active", key: "active", width: 10, center: true },
  ];
  wsM.columns = modelCols.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(wsM, 30);

  models.forEach((m, idx) => {
    const r = wsM.addRow({
      code: m.code,
      name: m.name,
      division: m.segment,
      group: m.group,
      cc: m.cc,
      exShowroom: m.exShowroom ?? 0,
      csdExShowroom: m.csdExShowroom ?? 0,
      rtoInd: m.rtoInd ?? 0,
      rtoComp: m.rtoComp ?? 0,
      rtoBh: m.rtoBh ?? 0,
      insurance: m.insurance ?? 0,
      ew: m.ew ?? 0,
      std: m.std ?? 0,
      opt: m.opt ?? 0,
      rsa: m.rsa ?? 0,
      servCharges: m.servCharges ?? 0,
      helmets: m.helmets ?? 0,
      ceramic: m.ceramic ?? 0,
      hypo: m.hypo ?? 0,
      onRoadPrice: m.onRoadPrice ?? 0,
      waitingPeriodDays: m.waitingPeriodDays ?? "",
      colors: (m.colors || []).join(", "),
      active: m.active ? "Yes" : "No",
    });
    r.height = 20;
    const isEven = idx % 2 === 1;
    const isBw = m.segment.toLowerCase().includes("bigwing");

    r.eachCell({ includeEmpty: true }, (cell, colNum) => {
      const def = modelCols[colNum - 1];
      cell.border = thinBorder;
      cell.font = { name: "Calibri", size: 10, bold: def.key === "code" || def.key === "onRoadPrice", color: { argb: OBSIDIAN } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isEven ? ZEBRA : WHITE } };
      cell.alignment = {
        vertical: "middle",
        horizontal: def.num ? "right" : def.center ? "center" : "left",
        wrapText: def.key === "colors",
      };
      if (def.num) cell.numFmt = "#,##0";
      if (def.key === "division") {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isBw ? BW_BG : RW_BG } };
        cell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: isBw ? WHITE : RW_TXT } };
      }
      if (def.key === "onRoadPrice") {
        cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: CRIMSON } };
      }
    });
  });

  wsM.autoFilter = { from: { row: 1, column: 1 }, to: { row: models.length + 1, column: modelCols.length } };
  // Excel dropdowns for Division & Active
  for (let row = 2; row <= Math.max(models.length + 30, 80); row++) {
    wsM.getCell(`C${row}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"RedWing,BigWing,EV"'] };
    wsM.getCell(`W${row}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Yes,No"'] };
  }

  // ==================== SHEET 2: Accessories ====================
  const wsA = wb.addWorksheet("Accessories", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 1, showGridLines: true }],
  });
  const accCols = [
    { header: "Code", key: "code", width: 12, center: true },
    { header: "ID", key: "id", width: 16, center: true },
    { header: "Name", key: "name", width: 30 },
    { header: "Division", key: "division", width: 12, center: true },
    { header: "Type", key: "type", width: 13, center: true },
    { header: "MRP", key: "mrp", width: 12, num: true },
    { header: "Model Applicability", key: "app", width: 24 },
    { header: "Price Editable", key: "edit", width: 14, center: true },
    { header: "Active", key: "active", width: 10, center: true },
  ];
  wsA.columns = accCols.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(wsA, 28);

  accessories.forEach((a, idx) => {
    const div = a.division || (a.id.startsWith("bw_") ? "BigWing" : "RedWing");
    const isBw = div === "BigWing";
    const r = wsA.addRow({
      code: a.partNo || a.id,
      id: a.id,
      name: a.name,
      division: div,
      type: a.kind === "std" ? "Standard" : "Optional",
      mrp: a.amount ?? 0,
      app: a.modelApplicability || "",
      edit: a.isPriceEditable ? "Yes" : "No",
      active: a.active ? "Yes" : "No",
    });
    r.height = 20;
    const isEven = idx % 2 === 1;
    r.eachCell({ includeEmpty: true }, (cell, colNum) => {
      const def = accCols[colNum - 1];
      cell.border = thinBorder;
      cell.font = { name: "Calibri", size: 10, bold: def.key === "code" || def.key === "name", color: { argb: OBSIDIAN } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isEven ? ZEBRA : WHITE } };
      cell.alignment = {
        vertical: "middle",
        horizontal: def.num ? "right" : def.center ? "center" : "left",
      };
      if (def.num) cell.numFmt = "#,##0";
      if (def.key === "division") {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isBw ? BW_BG : RW_BG } };
        cell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: isBw ? WHITE : RW_TXT } };
      }
      if (def.key === "type") {
        const isStd = a.kind === "std";
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isStd ? "FFDCFCE7" : "FFFEF3C7" } };
        cell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: isStd ? "FF166534" : "FF92400E" } };
      }
    });
  });

  wsA.autoFilter = { from: { row: 1, column: 1 }, to: { row: accessories.length + 1, column: accCols.length } };
  for (let row = 2; row <= Math.max(accessories.length + 30, 80); row++) {
    wsA.getCell(`D${row}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"RedWing,BigWing,Both"'] };
    wsA.getCell(`E${row}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Standard,Optional"'] };
    wsA.getCell(`H${row}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Yes,No"'] };
    wsA.getCell(`I${row}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Yes,No"'] };
  }

  const buffer = await wb.xlsx.writeBuffer();
  const fname = `Yash-Honda-Master-${new Date().toISOString().slice(0, 10)}.xlsx`;

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fname}"`,
      "Cache-Control": "no-store",
    },
  });
}
