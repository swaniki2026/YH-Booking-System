import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { readRoleMatrix, readStoredUsers, VISIBLE_ROLES } from "@/lib/access-control";
import { listV2Branches } from "@/lib/v2-db";

export async function GET() {
  try {
    const [users, roleMatrix, branchRes] = await Promise.all([
      readStoredUsers(),
      readRoleMatrix(),
      listV2Branches().catch(() => ({ branches: {} })),
    ]);

    const branchList = Object.values((branchRes as { branches?: Record<string, { name?: string; active?: boolean }> }).branches || {});
    const branchNames = Array.from(
      new Set([
        "All Branches",
        ...branchList
          .filter((b): b is { name: string; active?: boolean } => Boolean(b && b.active !== false && b.name))
          .map((b) => b.name),
      ])
    );

    const wb = new ExcelJS.Workbook();
    wb.creator = "Yash Honda BS Desk";
    wb.created = new Date();

    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: "thin", color: { argb: "FFE2E8F0" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    // ------------------------------------------------------------------
    // SHEET 1: Users List
    // ------------------------------------------------------------------
    const ws = wb.addWorksheet("Users List", {
      views: [{ state: "frozen", ySplit: 3 }],
    });

    ws.columns = [
      { key: "name", width: 26 },
      { key: "phone", width: 22 },
      { key: "email", width: 28 },
      { key: "role", width: 20 },
      { key: "branch", width: 22 },
      { key: "department", width: 18 },
      { key: "active", width: 14 },
      { key: "notes", width: 28 },
    ];

    // Title Banner (Row 1)
    ws.mergeCells("A1:H1");
    const tCell = ws.getCell("A1");
    tCell.value = "YASH HONDA · BOOKING SYSTEM — USERS & ACCESS LIST";
    tCell.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
    tCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC80025" } };
    tCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    ws.getRow(1).height = 34;

    // Subtitle Row (Row 2)
    ws.mergeCells("A2:H2");
    const sCell = ws.getCell("A2");
    const dt = new Date().toLocaleDateString("en-GB").replaceAll("/", "-");
    sCell.value = `Exported ${dt}  •  10-digit Mobile = Login ID & Default Password (no spaces or +91)  •  Edit & re-upload anytime via Admin → Users → Bulk Upload`;
    sCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF475569" } };
    sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    sCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    ws.getRow(2).height = 22;

    // Header Row (Row 3)
    const headers = [
      "Full Name *",
      "Mobile Number (10 digits) *",
      "Email (Optional)",
      "Role *",
      "Branch *",
      "Department / Team",
      "Active? *",
      "Notes / Remarks",
    ];
    const hRow = ws.getRow(3);
    hRow.height = 28;
    headers.forEach((h, i) => {
      const c = hRow.getCell(i + 1);
      c.value = h;
      c.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
      c.alignment = { vertical: "middle", horizontal: i === 6 ? "center" : "left", indent: i === 6 ? 0 : 1 };
      c.border = thinBorder;
    });
    ws.autoFilter = "A3:H3";

    const roleFormula = `"${VISIBLE_ROLES.join(",")}"`;
    const deptFormula = `"Management,Sales,Accounts,Back Office,PDI,HSRP"`;
    const activeFormula = `"Yes,No"`;
    const branchFormula = `"${branchNames.join(",").replace(/"/g, "")}"`;

    const totalRows = Math.max(30, users.length + 20);
    for (let i = 0; i < totalRows; i++) {
      const rNum = 4 + i;
      const row = ws.getRow(rNum);
      row.height = 24;
      const u = users[i];
      const zebra = i % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";

      const vals = u
        ? [u.name, u.phone, u.email || "", u.role, u.branch, u.department || "", u.active ? "Yes" : "No", u.notes || ""]
        : ["", "", "", "", "", "", "", ""];

      vals.forEach((v, ci) => {
        const cell = row.getCell(ci + 1);
        cell.value = v;
        cell.font = { name: "Calibri", size: 10.5, bold: ci === 0 && Boolean(u), color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
        cell.alignment = { vertical: "middle", horizontal: ci === 6 ? "center" : "left", indent: ci === 6 ? 0 : 1 };
        cell.border = thinBorder;
        if (ci === 1) cell.numFmt = "@";
        if (ci === 6 && u) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: u.active ? "FFDCFCE7" : "FFFEE2E2" },
          };
          cell.font = {
            name: "Calibri",
            size: 10.5,
            bold: true,
            color: { argb: u.active ? "FF166534" : "FFDC2626" },
          };
        }
      });

      // Excel dropdown validations (Branch allows free-text entry via errorStyle: "information")
      row.getCell(4).dataValidation = { type: "list", allowBlank: true, formulae: [roleFormula] };
      row.getCell(5).dataValidation = {
        type: "list",
        allowBlank: true,
        showErrorMessage: false,
        errorStyle: "information",
        formulae: [branchFormula],
      };
      row.getCell(6).dataValidation = { type: "list", allowBlank: true, formulae: [deptFormula] };
      row.getCell(7).dataValidation = { type: "list", allowBlank: true, formulae: [activeFormula] };
    }

    // ------------------------------------------------------------------
    // SHEET 2: Role Access Matrix
    // ------------------------------------------------------------------
    const wsR = wb.addWorksheet("Role Access Matrix", {
      views: [{ state: "frozen", ySplit: 3 }],
    });
    wsR.columns = [
      { width: 48 },
      ...VISIBLE_ROLES.map(() => ({ width: 16 })),
    ];

    wsR.mergeCells(1, 1, 1, VISIBLE_ROLES.length + 1);
    const rt = wsR.getCell(1, 1);
    rt.value = "YASH HONDA · ROLE ACCESS PERMISSIONS MATRIX";
    rt.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
    rt.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC80025" } };
    rt.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    wsR.getRow(1).height = 32;

    wsR.mergeCells(2, 1, 2, VISIBLE_ROLES.length + 1);
    const rs = wsR.getCell(2, 1);
    rs.value = "Default Yes / No permissions per role. Rare 1-off exceptions are handled as + Extra Duties inside Admin → Users → Edit / Duties.";
    rs.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF475569" } };
    rs.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    rs.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    wsR.getRow(2).height = 22;

    const rh = wsR.getRow(3);
    rh.height = 26;
    ["Permission / Screen", ...VISIBLE_ROLES].forEach((lbl, i) => {
      const c = rh.getCell(i + 1);
      c.value = lbl;
      c.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
      c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "center", indent: i === 0 ? 1 : 0 };
      c.border = thinBorder;
    });

    roleMatrix.forEach((rm, idx) => {
      const r = wsR.getRow(4 + idx);
      r.height = 23;
      const c0 = r.getCell(1);
      c0.value = rm.label;
      c0.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FF0F172A" } };
      c0.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF" } };
      c0.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      c0.border = thinBorder;

      VISIBLE_ROLES.forEach((roleName, ri) => {
        const yes = Boolean(rm.roles[roleName]);
        const c = r.getCell(ri + 2);
        c.value = yes ? "Yes" : "No";
        c.font = { name: "Calibri", size: 10, bold: true, color: { argb: yes ? "FF166534" : "FF64748B" } };
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: yes ? "FFDCFCE7" : "FFF1F5F9" } };
        c.alignment = { vertical: "middle", horizontal: "center" };
        c.border = thinBorder;
      });
    });

    // ------------------------------------------------------------------
    // SHEET 3: Instructions
    // ------------------------------------------------------------------
    const wsI = wb.addWorksheet("Instructions");
    wsI.columns = [{ width: 10 }, { width: 92 }];
    wsI.mergeCells("A1:B1");
    const it = wsI.getCell("A1");
    it.value = "YASH HONDA BOOKING SYSTEM — INSTRUCTIONS";
    it.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
    it.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC80025" } };
    it.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    wsI.getRow(1).height = 32;

    const steps = [
      ["1", "Open the 'Users List' sheet and enter one row per employee starting from Row 4."],
      ["2", "Enter a 10-digit Mobile Number with NO spaces or +91. This is their Login ID and initial Default Password."],
      ["3", "Use the Role dropdown (Owner, Admin, SM / GM, Accounts, Sales Executive, Back Office, PDI / HSRP Staff)."],
      ["4", "Branch: Pick from the dropdown list OR type any other location name freely."],
      ["5", "Review 'Role Access Matrix' and mark any Yes / No adjustments per role if needed."],
      ["6", "Upload the completed file back inside Admin → Users → ↑ Bulk Upload (.xlsx)."],
    ];
    steps.forEach(([num, txt], i) => {
      const r = wsI.getRow(3 + i);
      r.height = 24;
      const c1 = r.getCell(1);
      c1.value = num;
      c1.font = { bold: true, color: { argb: "FFC80025" } };
      c1.alignment = { vertical: "middle", horizontal: "center" };
      c1.border = thinBorder;
      const c2 = r.getCell(2);
      c2.value = txt;
      c2.font = { size: 10.5, color: { argb: "FF0F172A" } };
      c2.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      c2.border = thinBorder;
    });

    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="Yash-Honda-Booking-Users.xlsx"',
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not generate Excel export." }, { status: 500 });
  }
}
