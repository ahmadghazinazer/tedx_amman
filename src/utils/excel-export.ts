/** Lazy import keeps spreadsheet tools out of the initial dashboard bundle. All cells are literal strings. */
export async function downloadExcel(
  filename: string,
  columns: string[],
  rows: unknown[][],
) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "TEDxAmman";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Team follow-up");
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.addRow(columns);
  rows.forEach((row) => sheet.addRow(row.map((value) => String(value ?? ""))));
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE62B1E" },
  };
  sheet.columns.forEach((column, i) => {
    column.width = Math.min(55, Math.max(18, columns[i].length + 3));
  });
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, rows.length + 1), column: columns.length },
  };
  const bytes = await workbook.xlsx.writeBuffer();
  const blob = new Blob([bytes as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
