import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

export function exportTableToPdf(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  filename: string;
}) {
  const isWide = params.headers.length > 18;
  const doc = new jsPDF({
    orientation: "landscape",
    format: isWide ? "a3" : "a4",
  });
  doc.setFontSize(14);
  doc.text(params.title, 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(params.subtitle, 14, 22);

  autoTable(doc, {
    startY: 28,
    head: [params.headers],
    body: params.rows,
    styles: {
      fontSize: isWide ? 6 : 8,
      cellPadding: isWide ? 1.2 : 2.5,
    },
    headStyles: { fillColor: [15, 41, 66] },
  });

  doc.save(params.filename);
}

export function exportTableToExcel(params: {
  sheetName: string;
  headers: string[];
  rows: (string | number)[][];
  filename: string;
}) {
  const aoa = [params.headers, ...params.rows];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, params.sheetName);
  XLSX.writeFile(workbook, params.filename);
}
