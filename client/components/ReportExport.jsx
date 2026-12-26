import { useState } from "react";
import { Notice } from "./Notice.jsx";

export function ReportExport({ report }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download(format) {
    setBusy(true);
    setError("");
    try {
      let blob;
      if (format === "xlsx") {
        blob = await (await import("../reports/excel.js")).makeExcel(report);
      } else if (format === "docx") {
        blob = await (await import("../reports/word.js")).makeWord(report);
      } else {
        blob = await (await import("../reports/pdf.js")).makePdf(report);
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Поставки-${report.year}.${format}`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Не удалось сформировать файл. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="filter-actions">
        <button type="button" className="button button-secondary" disabled={busy} onClick={() => download("xlsx")}>Скачать Excel</button>
        <button type="button" className="button button-secondary" disabled={busy} onClick={() => download("docx")}>Скачать Word</button>
        <button type="button" className="button button-secondary" disabled={busy} onClick={() => download("pdf")}>Скачать PDF</button>
      </div>
      <Notice error>{error}</Notice>
    </div>
  );
}
