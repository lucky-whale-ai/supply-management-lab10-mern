import pdfMake from "pdfmake/build/pdfmake.js";
import fonts from "pdfmake/build/vfs_fonts.js";
import { columnLabels, reportRows, reportSubtitle, reportTitle } from "./rows.js";

pdfMake.addVirtualFileSystem(fonts);

const fills = { header: "#E5EDF3", group: "#F0F5F9", subtotal: "#EDF3F8", total: "#DFEBF3" };
const integer = new Intl.NumberFormat("ru-RU");
const price = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function tableRow({ kind, cells }) {
  if (kind === "group") {
    return [{ text: cells[0], colSpan: 5, bold: true, fillColor: fills.group }, {}, {}, {}, {}];
  }

  return cells.map((value, index) => ({
    text: typeof value === "number" ? (index === 1 ? price : integer).format(value) : value ?? "",
    alignment: index === 0 ? "left" : "right",
    bold: kind !== "detail",
    fillColor: fills[kind],
  }));
}

export function makePdf(report) {
  const document = {
    info: { title: reportTitle },
    pageSize: "A4",
    pageMargins: [36, 36, 36, 42],
    defaultStyle: { font: "Roboto", fontSize: 10, color: "#162636" },
    content: [
      { text: reportTitle, fontSize: 17, bold: true, margin: [0, 0, 0, 5] },
      { text: reportSubtitle(report.year), fontSize: 11, margin: [0, 0, 0, 14] },
      {
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: ["*", 64, 56, 70, 72],
          body: [{ kind: "header", cells: columnLabels }, ...reportRows(report)].map(tableRow),
        },
        layout: {
          hLineColor: () => "#D3DFE8",
          vLineColor: () => "#D3DFE8",
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
      },
    ],
    footer: (currentPage, pageCount) => ({
      text: `Страница ${currentPage} из ${pageCount}`,
      alignment: "right",
      fontSize: 9,
      margin: [36, 10, 36, 0],
    }),
  };

  return new Promise((resolve) => pdfMake.createPdf(document).getBlob(resolve));
}
