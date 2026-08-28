const db = require("../config/db");
const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const os = require("os");

const reportsDir = path.join(__dirname, "../reports");

if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

const formatLocalDateTime = (date) => {
  const pad = (value) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}`;
};

// const getStoragePath = () => {
//   // 👉 WINDOWS (for your current testing)
//   if (os.platform() === "win32") {
//     // Example: D: drive (change if needed)
//     const usbPath = "E:/";

//     if (fs.existsSync(usbPath)) {
//       return path.join(usbPath, "reports");
//     }

//     return null;
//   }

//   if (os.platform() === "linux") {
//     const basePath = "/media/pi";

//     if (!fs.existsSync(basePath)) return null;

//     const drives = fs.readdirSync(basePath);

//     if (!drives.length) return null;

//     // ✅ pick valid USB folder (ignore hidden files)
//     const usbDrive = drives.find((d) => !d.startsWith("."));

//     if (!usbDrive) return null;

//     return path.join(basePath, usbDrive, "reports");
//   }

//   return null;
// };

exports.getReportsList = (req, res) => {
  db.all(`SELECT * FROM reports ORDER BY created_at DESC`, [], (err, rows) => {
    if (err) {
      return res.status(500).json({
        error: err.message,
      });
    }

    res.json(rows);
  });
};

exports.createReport = (req, res) => {
  const {
    device_scope,
    device_id,
    parameter,
    range_type,
    from_date,
    to_date,
    from_time,
    to_time,
    formats,
  } = req.body;

  /* validation */
  if (!formats || !formats.length) {
    return res.status(400).json({
      error: "Select at least one format",
    });
  }

  let fromDateTime;
  let toDateTime;

  const now = new Date();

  /* ranges */

  if (range_type === "daily") {
    const from = new Date();
    from.setHours(0, 0, 0, 0);

    const to = new Date();
    to.setHours(23, 59, 59, 0);

    fromDateTime = formatLocalDateTime(from);
    toDateTime = formatLocalDateTime(to);
  } else if (range_type === "weekly") {
    const from = new Date();
    from.setDate(now.getDate() - 7);

    fromDateTime = formatLocalDateTime(from);
    toDateTime = formatLocalDateTime(now);
  } else if (range_type === "monthly") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);

    fromDateTime = formatLocalDateTime(from);
    toDateTime = formatLocalDateTime(now);
  } else if (range_type === "yearly") {
    const from = new Date(now.getFullYear(), 0, 1);

    fromDateTime = formatLocalDateTime(from);
    toDateTime = formatLocalDateTime(now);
  } else if (range_type === "custom") {
    fromDateTime = `${from_date} ${from_time || "00:00"}:00`;

    toDateTime = `${to_date} ${to_time || "23:59"}:00`;
  } else {
    return res.status(400).json({
      error: "Invalid range",
    });
  }

  /* query */

  let query = `
SELECT * FROM sensor_logs
WHERE timestamp BETWEEN ? AND ?
`;

  let params = [fromDateTime, toDateTime];

  if (device_scope === "single" && device_id) {
    query += ` AND device_id=?`;
    params.push(device_id);
  }

  query += ` ORDER BY timestamp ASC`;

  const storagePath = reportsDir;

  if (!storagePath) {
    return res.status(400).json({
      error: "USB not connected. Connect USB and generate again.",
    });
  }

  if (!fs.existsSync(storagePath)) {
    fs.mkdirSync(storagePath, { recursive: true });
  }

  /* data */

  db.all(query, params, async (err, rows) => {
    if (err) {
      return res.status(500).json({
        error: err.message,
      });
    }

    if (!rows.length) {
      return res.status(404).json({
        error: "No sensor data found",
      });
    }

    /* interval filtering */

    db.get(
      `SELECT interval_minutes
FROM alerts_config
LIMIT 1`,
      [],
      async (err, config) => {
        const interval = config?.interval_minutes || 5;

    const filteredRows = [];

    // Keep separate last timestamp for each device
    const lastTimeByDevice = new Map();

    rows.forEach(row => {
      const current = new Date(row.timestamp);
      const deviceId = Number(row.device_id);

      const lastTime = lastTimeByDevice.get(deviceId);

      // First record for this device
      if (!lastTime) {
        filteredRows.push(row);
        lastTimeByDevice.set(deviceId, current);
        return;
      }

      const diff = (current - lastTime) / 1000 / 60;

      if (diff >= interval) {
        filteredRows.push(row);
        lastTimeByDevice.set(deviceId, current);
      }
    });

        try {
          /* create ONE report row */

          db.run(
            `INSERT INTO reports(
report_type,
parameter,
downloaded_by,
status,
format,
file_path,
created_at
)
VALUES(?,?,?,?,?,?,?)`,
            [
              range_type,
              parameter,
              "admin",
              "completed",
              formats.join(","),
              "pending",
              formatLocalDateTime(new Date()),
            ],

            async function (err) {
              if (err) {
                return res.status(500).json({
                  error: err.message,
                });
              }

              const reportId = this.lastID;

              let savedPaths = [];

              /* LOOP BOTH FORMATS */

              for (const fmt of formats) {
                const ext = fmt === "excel" ? "xlsx" : "pdf";

                const finalFile = path.join(
                  storagePath,
                  `report_${reportId}_${fmt}.${ext}`,
                );

/* EXCEL */
if (fmt === "excel") {
  const workbook = new ExcelJS.Workbook();

  const sheet = workbook.addWorksheet("Sensor Report", {
    views: [{ state: "frozen", ySplit: 11 }], // freeze everything above the table
  });

  sheet.columns = [
    { key: "device_id", width: 14 },
    { key: "temperature", width: 16 },
    { key: "humidity", width: 14 },
    { key: "battery", width: 12 },
    { key: "timestamp", width: 24 },
  ];

  // ---- colors (same palette as PDF) ----
  const primary = "FFEF4444";
  const lightBlue = "FFEAF2F8";
  const border = "FFD9E2F3";
  const textColor = "FF263238";
  const muted = "FF607D8B";
  const white = "FFFFFFFF";

  const totalRecords = filteredRows.length;
  const uniqueDevices = [...new Set(filteredRows.map((r) => r.device_id))].length;

  // ================================================
  // ROW 1 - TITLE BANNER
  // ================================================
  sheet.mergeCells("A1:E1");
  sheet.getRow(1).height = 34;
  const titleCell = sheet.getCell("A1");
  titleCell.value = "IOT SENSOR REPORT";
  titleCell.font = { name: "Calibri", size: 18, bold: true, color: { argb: white } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: primary } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // ================================================
  // ROW 2 - GENERATED TIMESTAMP
  // ================================================
  sheet.mergeCells("A2:E2");
  sheet.getRow(2).height = 18;
  const genCell = sheet.getCell("A2");
  genCell.value = `Generated: ${new Date().toLocaleString()}`;
  genCell.font = { name: "Calibri", size: 9, color: { argb: "FFDCEAF7" } };
  genCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: primary } };
  genCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // ================================================
  // ROW 4 - "Report Information" section title
  // ================================================
  sheet.mergeCells("A4:E4");
  sheet.getCell("A4").value = "Report Information";
  sheet.getCell("A4").font = { name: "Calibri", size: 12, bold: true, color: { argb: textColor } };

  // ---- Report Range box (A5:B5) ----
  sheet.mergeCells("A5:B5");
  const rangeCell = sheet.getCell("A5");
  rangeCell.value = { richText: [
    { font: { size: 8, color: { argb: muted } }, text: "REPORT RANGE\n" },
    { font: { size: 10, bold: true, color: { argb: textColor } }, text: range_type.toUpperCase() },
  ]};
  rangeCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  rangeCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: lightBlue } };

  // ---- Device Scope box (D5:E5) ----
  sheet.mergeCells("D5:E5");
  const scopeCell = sheet.getCell("D5");
  scopeCell.value = { richText: [
    { font: { size: 8, color: { argb: muted } }, text: "DEVICE SCOPE\n" },
    { font: { size: 10, bold: true, color: { argb: textColor } }, text: device_scope === "single" ? `Device ${device_id}` : "All Devices" },
  ]};
  scopeCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  scopeCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: lightBlue } };

  sheet.getRow(5).height = 32;

  // ================================================
  // ROW 6 - Monitoring Period
  // ================================================
  sheet.mergeCells("A6:E6");
  const periodCell = sheet.getCell("A6");
  periodCell.value = { richText: [
    { font: { size: 9, bold: true, color: { argb: textColor } }, text: "Monitoring Period:  " },
    { font: { size: 9, color: { argb: muted } }, text: `${fromDateTime}   →   ${toDateTime}` },
  ]};
  sheet.getRow(6).height = 16;

  // ================================================
  // ROW 8 - "Summary" section title
  // ================================================
  sheet.mergeCells("A8:E8");
  sheet.getCell("A8").value = "Summary";
  sheet.getCell("A8").font = { name: "Calibri", size: 12, bold: true, color: { argb: textColor } };

  // ---- Total Records box (A9:B9) ----
  sheet.mergeCells("A9:B9");
  const recCell = sheet.getCell("A9");
  recCell.value = { richText: [
    { font: { size: 8, color: { argb: muted } }, text: "TOTAL RECORDS\n" },
    { font: { size: 14, bold: true, color: { argb: primary } }, text: String(totalRecords) },
  ]};
  recCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  recCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F9FB" } };
  recCell.border = { top: { style: "thin", color: { argb: border } }, bottom: { style: "thin", color: { argb: border } }, left: { style: "thin", color: { argb: border } }, right: { style: "thin", color: { argb: border } } };

  // ---- Devices box (D9:E9) ----
  sheet.mergeCells("D9:E9");
  const devCell = sheet.getCell("D9");
  devCell.value = { richText: [
    { font: { size: 8, color: { argb: muted } }, text: "DEVICES\n" },
    { font: { size: 14, bold: true, color: { argb: primary } }, text: String(uniqueDevices) },
  ]};
  devCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  devCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F9FB" } };
  devCell.border = { top: { style: "thin", color: { argb: border } }, bottom: { style: "thin", color: { argb: border } }, left: { style: "thin", color: { argb: border } }, right: { style: "thin", color: { argb: border } } };

  sheet.getRow(9).height = 34;

  // ================================================
  // ROW 11 - TABLE HEADER
  // ================================================
  const headerRow = sheet.getRow(11);
  headerRow.values = ["Device ID", "Temperature", "Humidity", "Battery", "Timestamp"];
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: primary } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFB7293A" } },
      bottom: { style: "thin", color: { argb: "FFB7293A" } },
      left: { style: "thin", color: { argb: "FFB7293A" } },
      right: { style: "thin", color: { argb: "FFB7293A" } },
    };
  });

  // ================================================
  // TABLE ROWS - plain data, no highlighting
  // ================================================
  filteredRows.forEach((r, i) => {
    const row = sheet.addRow(r);
    row.height = 18;

    row.eachCell((cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF333333" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE0E0E0" } },
        bottom: { style: "thin", color: { argb: "FFE0E0E0" } },
        left: { style: "thin", color: { argb: "FFE0E0E0" } },
        right: { style: "thin", color: { argb: "FFE0E0E0" } },
      };

      if (i % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F7F9" } };
      }

      if (colNumber === 2) cell.numFmt = '0.0"°C"';
      if (colNumber === 3) cell.numFmt = '0.0"%"';
      if (colNumber === 4) cell.numFmt = '0"%"';
      if (colNumber === 5) cell.numFmt = "dd/mm/yyyy hh:mm:ss AM/PM";
    });
  });

  // ---- Auto filter on the table header ----
  sheet.autoFilter = {
    from: { row: 11, column: 1 },
    to: { row: 11, column: 5 },
  };

  await workbook.xlsx.writeFile(finalFile);

  savedPaths.push(finalFile);
}

                /* PDF */
                if (fmt === "pdf") {
                  const doc = new PDFDocument({
                    size: "A4",
                    margin: 40,
                    bufferPages: true,
                  });

                  const stream = fs.createWriteStream(finalFile);

                  doc.pipe(stream);

                  // --------------------------------------------------
                  // COLORS
                  // --------------------------------------------------
                  const primary = "#EF4444";
                  const lightBlue = "#EAF2F8";
                  const border = "#D9E2F3";
                  const textColor = "#263238";
                  const muted = "#607D8B";
                  const white = "#FFFFFF";

                  // --------------------------------------------------
                  // HEADER
                  // --------------------------------------------------
                  doc.rect(0, 0, doc.page.width, 90).fill(primary);

                  doc
                    .fillColor(white)
                    .font("Helvetica-Bold")
                    .fontSize(22)
                    .text("IOT SENSOR REPORT", 40, 25);

                  doc
                    .fillColor("#DCEAF7")
                    .fontSize(8)
                    .text(`Generated: ${new Date().toLocaleString()}`, 40, 68);

                  // --------------------------------------------------
                  // REPORT INFORMATION
                  // --------------------------------------------------
                  let currentY = 115;

                  doc
                    .fillColor(textColor)
                    .font("Helvetica-Bold")
                    .fontSize(14)
                    .text("Report Information", 40, currentY);

                  currentY += 25;

                  const infoBoxWidth = 250;
                  const infoBoxHeight = 42;

                  // Range
                  doc
                    .roundedRect(40, currentY, infoBoxWidth, infoBoxHeight, 6)
                    .fill(lightBlue);

                  doc
                    .fillColor(muted)
                    .font("Helvetica")
                    .fontSize(8)
                    .text("REPORT RANGE", 52, currentY + 8);

                  doc
                    .fillColor(textColor)
                    .font("Helvetica-Bold")
                    .fontSize(10)
                    .text(range_type.toUpperCase(), 52, currentY + 21);

                  // Scope
                  doc
                    .roundedRect(305, currentY, infoBoxWidth, infoBoxHeight, 6)
                    .fill(lightBlue);

                  doc
                    .fillColor(muted)
                    .font("Helvetica")
                    .fontSize(8)
                    .text("DEVICE SCOPE", 317, currentY + 8);

                  doc
                    .fillColor(textColor)
                    .font("Helvetica-Bold")
                    .fontSize(10)
                    .text(
                      device_scope === "single"
                        ? `Device ${device_id}`
                        : "All Devices",
                      317,
                      currentY + 21,
                    );

                  currentY += 60;

                  // --------------------------------------------------
                  // DATE RANGE
                  // --------------------------------------------------
                  doc
                    .fillColor(textColor)
                    .font("Helvetica-Bold")
                    .fontSize(11)
                    .text("Monitoring Period", 40, currentY);

                  currentY += 18;

                  doc
                    .fillColor(muted)
                    .font("Helvetica")
                    .fontSize(9)
                    .text(`${fromDateTime}  →  ${toDateTime}`, 40, currentY);

                  currentY += 35;

                  // --------------------------------------------------
                  // SUMMARY
                  // --------------------------------------------------
                  const totalRecords = filteredRows.length;

                  const uniqueDevices = [
                    ...new Set(filteredRows.map((r) => r.device_id)),
                  ].length;

                  doc
                    .fillColor(textColor)
                    .font("Helvetica-Bold")
                    .fontSize(11)
                    .text("Summary", 40, currentY);

                  currentY += 20;

                  const summaryWidth = 245;
                  const summaryHeight = 48;

                  // Records
                  doc
                    .roundedRect(40, currentY, summaryWidth, summaryHeight, 6)
                    .lineWidth(1)
                    .fillAndStroke("#F7F9FB", border);

                  doc
                    .fillColor(muted)
                    .font("Helvetica")
                    .fontSize(8)
                    .text("TOTAL RECORDS", 52, currentY + 9);

                  doc
                    .fillColor(primary)
                    .font("Helvetica-Bold")
                    .fontSize(16)
                    .text(totalRecords.toString(), 52, currentY + 23);

                  // Devices
                  doc
                    .roundedRect(300, currentY, summaryWidth, summaryHeight, 6)
                    .lineWidth(1)
                    .fillAndStroke("#F7F9FB", border);

                  doc
                    .fillColor(muted)
                    .font("Helvetica")
                    .fontSize(8)
                    .text("DEVICES", 312, currentY + 9);

                  doc
                    .fillColor(primary)
                    .font("Helvetica-Bold")
                    .fontSize(16)
                    .text(uniqueDevices.toString(), 312, currentY + 23);

                  currentY += 75;

                  // --------------------------------------------------
// TABLE
// --------------------------------------------------
const tableX = 40;

const columns = [
  {
    title: "Device ID",
    x: tableX,
    width: 85,
  },
  {
    title: "Temperature",
    x: tableX + 85,
    width: 105,
  },
  {
    title: "Humidity",
    x: tableX + 190,
    width: 95,
  },
  {
    title: "Battery",
    x: tableX + 285,
    width: 80,
  },
  {
    title: "Timestamp",
    x: tableX + 365,
    width: 150,
  },
];

const tableWidth = 515;
const rowHeight = 25;
const headerHeight = 28;

// --------------------------------------------------
// TABLE HEADER
// --------------------------------------------------
const drawTableHeader = () => {
  doc
    .rect(tableX, currentY, tableWidth, headerHeight)
    .fill(primary);

  columns.forEach((column) => {
    doc
      .fillColor(white)
      .font("Helvetica-Bold")
      .fontSize(8)
      .text(
        column.title,
        column.x + 6,
        currentY + 9,
        {
          width: column.width - 12,
          align: "left",
        }
      );
  });

  currentY += headerHeight;
};

// --------------------------------------------------
// FIRST TABLE HEADER
// --------------------------------------------------
drawTableHeader();

// --------------------------------------------------
// TABLE ROWS
// --------------------------------------------------
filteredRows.forEach((r, index) => {

  // ------------------------------------------------
  // PAGE BREAK
  // ------------------------------------------------
  if (
    currentY + rowHeight >
    doc.page.height - 40
  ) {
    doc.addPage();

    currentY = 40;

    drawTableHeader();
  }

  // ------------------------------------------------
  // ALTERNATING ROW BACKGROUND
  // ------------------------------------------------
  if (index % 2 === 0) {
    doc
      .rect(
        tableX,
        currentY,
        tableWidth,
        rowHeight
      )
      .fill("#F7F9FB");
  }

  // ------------------------------------------------
  // ROW BORDER
  // ------------------------------------------------
  doc
    .rect(
      tableX,
      currentY,
      tableWidth,
      rowHeight
    )
    .strokeColor(border)
    .lineWidth(0.5)
    .stroke();

  // ------------------------------------------------
  // DATA
  // ------------------------------------------------
  const timestamp = new Date(
    r.timestamp
  ).toLocaleString();

  const values = [
    r.device_id ?? "-",

    r.temperature != null
      ? `${r.temperature} °C`
      : "-",

    r.humidity != null
      ? `${r.humidity} %`
      : "-",

    r.battery != null
      ? `${r.battery} %`
      : "-",

    timestamp,
  ];

  columns.forEach((column, i) => {
    doc
      .fillColor(textColor)
      .font("Helvetica")
      .fontSize(7.5)
      .text(
        String(values[i]),
        column.x + 6,
        currentY + 8,
        {
          width: column.width - 12,
          height: rowHeight - 8,
          align: "left",
          lineBreak: false,
        }
      );
  });

  currentY += rowHeight;
});


                  doc.end();

                  await new Promise((resolve, reject) => {
                    stream.on("finish", resolve);
                    stream.on("error", reject);
                  });

                  savedPaths.push(finalFile);
                }
              }

              /* save paths */
              db.run(
                `UPDATE reports
                  SET file_path=?
                  WHERE id=?`,
                [savedPaths.join("|"), reportId],
              );

              return res.json({
                message: "PDF and Excel generated",
                report_id: reportId,
              });
            },
          );
        } catch (e) {
          return res.status(500).json({
            error: e.message,
          });
        }
      },
    );
  });
};

exports.downloadReport = (req, res) => {
  const { id, type } = req.params;

  db.get(
    `SELECT * FROM reports
WHERE id=?`,
    [id],

    (err, row) => {
      if (!row) {
        return res.status(404).json({
          error: "Report not found",
        });
      }

      const files = row.file_path.split("|");

      let targetFile = "";

      if (type === "pdf") {
        targetFile = files.find((f) => f.endsWith(".pdf"));
      }

      if (type === "excel") {
        targetFile = files.find((f) => f.endsWith(".xlsx"));
      }

      if (!targetFile || !fs.existsSync(targetFile)) {
        return res.status(404).json({
          error: "Report file missing on disk",
        });
      }

      res.download(targetFile);
    },
  );
};
