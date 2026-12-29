import { formatDateLongID } from "@/lib/utils/format";

// ============================================================================
// PENGATURAN FORMAT LAPORAN PDF — Mudah diubah sesuai kebutuhan kantor
// ============================================================================
export const PDF_LAYOUT = {
  instansiNama:
    process.env.NEXT_PUBLIC_INSTANSI_NAMA ||
    "BADAN PUSAT STATISTIK KABUPATEN KLATEN",
  instansiAlamat:
    process.env.NEXT_PUBLIC_INSTANSI_ALAMAT ||
    "Jl. Veteran No. 78, Barenglor, Klaten Utara, Kabupaten Klaten 57438",
  subJudulKop: "Sistem Pencatatan Persediaan Barang Internal",
  orientation: "landscape" as "portrait" | "landscape", // Ubah ke "portrait" jika ingin kertas tegak
  marginX: 14, // Margin kiri & kanan (mm)
  logoWidth: 16, // Lebar logo BPS (mm)
  logoHeight: 16, // Tinggi logo BPS (mm)
  tableFontSize: 8.2,
  headerFillRgb: [15, 41, 66] as [number, number, number], // Warna header tabel (#0F2942)
  ttdKiriJabatan: "Kasubbag Umum BPS Kab. Klaten",
  ttdKananJabatan: "Pengelola Persediaan Barang",
};

export interface ExportTableConfig {
  filenameBase: string;
  sheetName: string;
  title: string;
  subtitle: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  columnAlignments?: Record<number, "left" | "center" | "right">;
  summaryLine?: string;
  orientation?: "portrait" | "landscape";
}

async function loadLogoDataUrl(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/images/logo-bps.png");
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Gagal membaca logo"));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// Ekspor PDF resmi (dynamic import agar halaman Laporan tetap ringan)
export async function exportReportToPDF(config: ExportTableConfig): Promise<void> {
  const [{ default: jsPDF }, { default: autoTable }, logoDataUrl] =
    await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
      loadLogoDataUrl(),
    ]);

  const doc = new jsPDF({
    orientation: config.orientation ?? PDF_LAYOUT.orientation,
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const { marginX } = PDF_LAYOUT;
  const printDateText = formatDateLongID(new Date());

  // 1. Logo BPS di kiri kop surat
  if (logoDataUrl) {
    try {
      doc.addImage(
        logoDataUrl,
        "PNG",
        marginX,
        11,
        PDF_LAYOUT.logoWidth,
        PDF_LAYOUT.logoHeight
      );
    } catch {
      // Abaikan jika gagal decode gambar
    }
  }

  // 2. Teks Kop Instansi (Warna Hitam)
  const headerCenterX = pageWidth / 2;
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(PDF_LAYOUT.instansiNama, headerCenterX, 16, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(0, 0, 0);
  doc.text(PDF_LAYOUT.instansiAlamat, headerCenterX, 21.2, { align: "center" });
  doc.text(PDF_LAYOUT.subJudulKop, headerCenterX, 25.5, { align: "center" });

  // Garis pemisah kop ganda (Hitam)
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.7);
  doc.line(marginX, 29.5, pageWidth - marginX, 29.5);
  doc.setLineWidth(0.25);
  doc.line(marginX, 30.6, pageWidth - marginX, 30.6);

  // 3. Judul Laporan & Tanggal Cetak
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text(config.title.toUpperCase(), marginX, 37.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 30, 30);
  doc.text(config.subtitle, marginX, 42.5);
  doc.text(`Tanggal Cetak: ${printDateText}`, pageWidth - marginX, 42.5, {
    align: "right",
  });

  // 4. Tabel Data
  const colStyles: Record<number, { halign?: "left" | "center" | "right" }> = {};
  if (config.columnAlignments) {
    for (const [idx, align] of Object.entries(config.columnAlignments)) {
      colStyles[Number(idx)] = { halign: align };
    }
  }

  autoTable(doc, {
    startY: 46,
    head: [config.columns],
    body:
      config.rows.length > 0
        ? config.rows
        : [["Tidak ada data untuk filter yang dipilih."]],
    margin: { left: marginX, right: marginX },
    styles: {
      font: "helvetica",
      fontSize: PDF_LAYOUT.tableFontSize,
      cellPadding: 2.6,
      textColor: [0, 0, 0],
      fillColor: [255, 255, 255],
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      valign: "middle",
    },
    headStyles: {
      fillColor: PDF_LAYOUT.headerFillRgb,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: PDF_LAYOUT.tableFontSize + 0.1,
      halign: "center",
      valign: "middle",
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255],
    },
    columnStyles: colStyles,
    didParseCell: (data) => {
      if (data.section === "head") {
        data.cell.styles.halign = "center";
        data.cell.styles.valign = "middle";
      }
    },
    didDrawPage: (data) => {
      const pageNum = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Dicetak melalui Sistem Persediaan BPS Kab. Klaten — Halaman ${data.pageNumber} dari ${pageNum}`,
        pageWidth - marginX,
        pageHeight - 7,
        { align: "right" }
      );
    },
  });

  // 5. Ringkasan & Blok Tanda Tangan
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 56;
  let currentY = finalY + 6;

  if (config.summaryLine) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.8);
    doc.setTextColor(15, 41, 66);
    doc.text(config.summaryLine, marginX, currentY);
    currentY += 8;
  }

  if (currentY + 34 > pageHeight - 12) {
    doc.addPage();
    currentY = 20;
  }

  const leftSignX = marginX + 32;
  const rightSignX = pageWidth - marginX - 40;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);

  doc.text("Mengetahui,", leftSignX, currentY, { align: "center" });
  doc.text(PDF_LAYOUT.ttdKiriJabatan, leftSignX, currentY + 4.5, {
    align: "center",
  });

  doc.text(`Klaten, ${printDateText}`, rightSignX, currentY, { align: "center" });
  doc.text(PDF_LAYOUT.ttdKananJabatan, rightSignX, currentY + 4.5, {
    align: "center",
  });

  doc.setDrawColor(148, 163, 184);
  doc.line(leftSignX - 28, currentY + 24, leftSignX + 28, currentY + 24);
  doc.line(rightSignX - 28, currentY + 24, rightSignX + 28, currentY + 24);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("NIP. ..........................................", leftSignX, currentY + 28.5, {
    align: "center",
  });
  doc.text("NIP. ..........................................", rightSignX, currentY + 28.5, {
    align: "center",
  });

  doc.save(`${config.filenameBase}.pdf`);
}

// Ekspor Excel .xlsx (dynamic import)
export async function exportReportToExcel(config: ExportTableConfig): Promise<void> {
  const XLSX = await import("xlsx");
  const printDateText = formatDateLongID(new Date());
  const aoa: Array<Array<string | number>> = [
    [PDF_LAYOUT.instansiNama],
    [config.title],
    [`${config.subtitle} | Tanggal Cetak: ${printDateText}`],
    [],
    config.columns,
    ...config.rows,
  ];

  if (config.summaryLine) {
    aoa.push([], [config.summaryLine]);
  }

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const colWidths = config.columns.map((col, idx) => {
    let maxLen = col.length;
    for (const row of config.rows) {
      const cellStr = String(row[idx] ?? "");
      if (cellStr.length > maxLen) maxLen = cellStr.length;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 10), 48) };
  });
  worksheet["!cols"] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, config.sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${config.filenameBase}.xlsx`);
}
