// Builds report/paper.docx (2 pages A4). Run: npm install docx; node report/build_paper.js report/paper.docx report/figure_hours.png
const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType,
  BorderStyle, ShadingType, LevelFormat, ExternalHyperlink, ImageRun,
} = require("docx");

const OUT = process.argv[2];
const FIG = process.argv[3];
const png = fs.readFileSync(FIG);
const figW = 620, figH = Math.round(figW * png.readUInt32BE(20) / png.readUInt32BE(16));
const FONT = "Calibri";
const BODY = 22;          // 11 pt
const SMALL = 18;         // 9 pt, tables

const t = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || BODY, bold: o.bold, italics: o.italics });
const p = (runs, o = {}) => new Paragraph({
  children: typeof runs === "string" ? [t(runs)] : runs,
  spacing: { before: o.before ?? 0, after: o.after ?? 80, line: 252 },
  alignment: o.align || AlignmentType.JUSTIFIED,
  ...(o.numbering ? { numbering: o.numbering } : {}),
});
const h = (text) => new Paragraph({
  children: [t(text, { bold: true, size: 24 })],
  spacing: { before: 140, after: 60 }, keepNext: true,
  border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "999999", space: 1 } },
});
const bullet = (runs) => p(runs, { numbering: { reference: "dots", level: 0 }, after: 30 });

// table helpers: widths in DXA, sum = 9638 (A4 width 11906 - 2 x 1134 margins)
const cell = (text, w, o = {}) => new TableCell({
  width: { size: w, type: WidthType.DXA },
  shading: o.head ? { type: ShadingType.CLEAR, color: "auto", fill: "E8EEF4" } : undefined,
  margins: { top: 30, bottom: 30, left: 80, right: 80 },
  children: [new Paragraph({ children: [t(text, { size: SMALL, bold: o.head || o.bold })], spacing: { after: 0 } })],
});
const table = (widths, rows) => new Table({
  width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
  columnWidths: widths,
  rows: rows.map((r, i) => new TableRow({ tableHeader: i === 0, children: r.map((c, j) => cell(c, widths[j], { head: i === 0 })) })),
});
const link = (text, url) => new ExternalHyperlink({ link: url, children: [new TextRun({ text, font: FONT, size: BODY, style: "Hyperlink" })] });

const children = [
  new Paragraph({ children: [t("When and where to run and air your flat in Warsaw", { bold: true, size: 32 })], spacing: { after: 40 } }),
  new Paragraph({ children: [t("58.7 million air quality measurements, 2017-2023 · Big Data Analytics, University of Warsaw, 2026/27", { italics: true, size: 20 })], spacing: { after: 20 } }),
  new Paragraph({ children: [t("Authors: [names, student IDs]", { size: 20 })], spacing: { after: 20 } }),
  new Paragraph({ children: [t("Dashboard: ", { size: 20 }), link("warszawa-bieganie.streamlit.app", "https://warszawa-bieganie.streamlit.app"), t(" · Code: ", { size: 20 }), link("github.com/malgorzataciolek/poland-air-quality-big-data", "https://github.com/malgorzataciolek/poland-air-quality-big-data")], spacing: { after: 60 } }),

  h("1. Problem and recommendation"),
  p("Students in Warsaw run outdoors and air their flats every day, mostly without knowing when the air is worst. We asked: at what time of day, in which season and where is the air in Warsaw cleanest?"),
  p([t("We found ", {}), t("X", { bold: true }), t(": in the heating season (October-March) the cleanest two hours in parks and housing estates are 13:00-15:00 and the dirtiest 20:00-22:00 (112% vs 176% of the WHO guideline). Next to busy roads NO"), t("2"), t(" is about twice as high. Wind matters more than frost: on calm winter days 91% of days exceed the WHO PM2.5 guideline, on windy days 21%.")]),
  p([t("So we recommend ", {}), t("Y", { bold: true }), t(": in winter, run and air your flat around midday, never in the evening; choose parks over main roads; on cold, calm days train indoors. In summer, run in the morning (08:00-10:00).")]),

  h("2. Data"),
  bullet([t("GIOŚ air quality measurements 2017-2023 ", { bold: true }), t("(Kaggle, wisekinder, version 14, Apache 2.0): 207 yearly CSV files, ~420 MB, in wide format (a column per station, different stations every year), 1-hour and 24-hour averages of 60 pollutants.")]),
  bullet([t("Station metadata: ", { bold: true }), t("1,116 stations with type (background, traffic, industrial), voivodeship, coordinates and 296 old station codes.")]),
  bullet([t("Daily weather: ", { bold: true }), t("3.16 GB, 10.7 million rows, 138 places around Warsaw and Kraków, 2019-01-01 to 2024-08-20.")]),

  h("3. Methodology: medallion pipeline on Google Cloud"),
  p("Code: Python, SQL and PySpark in five notebooks. Storage: a Cloud Storage bucket and BigQuery in Warsaw (europe-central2). Spark runs on Dataproc Serverless through Spark Connect, so the laptop needs no Java and almost no memory.", { after: 60 }),
  table([1500, 5638, 2500], [
    ["Layer", "What we did", "Result"],
    ["Ingestion (Python)", "Streamed 210 files from the Kaggle API into the bucket, in year=YYYY folders (partitioning). Skipped the joint_data folder (duplicates of the yearly files), unzipped zipped downloads, checked sizes.", "210 files, 3.6 GB"],
    ["Bronze (PySpark)", "Kept every line of every file as text, plus source_file and loaded_at: files with different columns cannot share one CSV schema.", "726,927 lines; 10.7 M weather rows"],
    ["Silver (PySpark)", "Wide to long: each line joined with its own file header (broadcast join) and exploded into one row per value. Typed timestamps (end of hour, no daylight saving), 30 old station codes mapped, empty cells dropped, 12,735 duplicates removed. Partitioned by month, clustered by pollutant and station.", "58,669,052 measurements, 84 partitions"],
    ["Gold (BigQuery SQL)", "Star schema: fact_measurement, fact_daily_air_quality (valid day = 24-hour sample or ≥ 18 hourly values), fact_weather_daily; dim_station, dim_pollutant (units, WHO 2021 and EU norms), dim_date (heating season).", "4.1 M station-days"],
    ["Semantic layer", "One definition per business term in metrics.yaml (smog day, typical level, WHO exceedance), four BigQuery views and a function that builds SQL from the definitions.", "same numbers everywhere"],
    ["Dashboard (Streamlit)", "Small aggregates exported through the semantic layer; public link, no cloud account or keys needed to view it.", "261 KB of data"],
  ]),
  p("Partitioning follows the course rules: by month, not by day (2,500 tiny partitions would be the small files problem). A question about PM2.5 in January 2023 reads 16 MB instead of 779 MB. Every layer ends with CHECK queries: 207 of 207 files loaded, one header per file, unique keys in every table, no fact without its dimension, and no value lost from bronze to silver (58,681,787 non-empty cells = rows + removed duplicates).", { before: 80 }),

  h("4. Results (Warsaw, 2019-2023, hours 06:00-22:00)"),
  p("Air quality index = level of a pollutant ÷ its WHO 2021 guideline (24-hour; ozone 8-hour); the worst of PM2.5, PM10, NO2 and O3 decides.", { after: 60 }),
  table([2700, 2312, 2312, 2314], [
    ["Season and place", "Best 2 hours", "Worst 2 hours", "Main pollutant"],
    ["Winter, parks and estates", "13:00-15:00 (112%)", "20:00-22:00 (176%)", "PM2.5 (home heating)"],
    ["Winter, busy roads", "10:00-12:00 (166%)", "16:00-18:00 (223%)", "NO2 (traffic)"],
    ["Summer, parks and estates", "08:00-10:00 (68%)", "20:00-22:00 (135%)", "NO2"],
    ["Summer, busy roads", "09:00-11:00 (167%)", "19:00-21:00 (244%)", "NO2"],
  ]),
  p("Traffic stations measure higher means than background stations: NO2 42.7 vs 20.6 µg/m³, PM10 36.2 vs 23.1, PM2.5 19.3 vs 16.5. In the heating season, 91% of calm days (wind below 10 km/h, n = 276) exceed the WHO PM2.5 guideline, against 21% of windy days (above 20 km/h, n = 71). Warsaw had 42 PM10 smog days (city mean above the EU limit of 50 µg/m³) in the 2017/18 heating season and 5 in 2022/23.", { before: 80 }),
  new Paragraph({ children: [new ImageRun({ type: "png", data: png, transformation: { width: figW, height: figH },
    altText: { title: "Air quality index by hour", description: "Air quality index by hour, winter and summer, parks and busy roads, Warsaw 2019-2023", name: "figure_hours" } })],
    alignment: AlignmentType.CENTER, spacing: { before: 60, after: 20 } }),
  new Paragraph({ children: [t("Figure 1. Air quality index by hour in Warsaw, 2019-2023 (worst of PM2.5, PM10, NO2, O3; 100% = WHO guideline). Winter evenings and busy roads are the worst; winter middays and summer mornings in parks are the best.", { italics: true, size: 18 })], spacing: { after: 60 }, alignment: AlignmentType.JUSTIFIED }),

  h("5. Robustness and limitations"),
  bullet([t("Network change: ", { bold: true }), t("new stations open every year, so we checked the trend on the same stations measuring in all 7 years: PM2.5 fell from 18.4 to 12.6 µg/m³ (2 stations), PM10 from 27.7 to 20.9 (4 stations). The improvement is real, not an effect of new stations.")]),
  bullet([t("The index compares hourly means with 24-hour guidelines: ", { bold: true }), t("it ranks hours, it does not test compliance.")]),
  bullet([t("Coverage: ", { bold: true }), t("Warsaw has only two hourly traffic stations; ozone is measured only at background stations; weather starts in 2019; the 2021 BaP file has no station codes and is excluded. The results are patterns from past years, not a forecast.")]),

  h("6. Reproducibility and cost"),
  p("All code, the definitions and the dashboard data are in the public repository; the notebooks run in order from a laptop. The whole project used about 1 USD of Google Cloud credits: 9.6 DCU-hours of Spark and 49 GB of BigQuery reads (within the free 1 TB per month)."),
];

const doc = new Document({
  styles: { default: { document: { run: { font: FONT, size: BODY } } } },
  numbering: { config: [{ reference: "dots", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
  sections: [{ properties: { page: { margin: { top: 1080, bottom: 1080, left: 1134, right: 1134 } } }, children }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(OUT, b); console.log("written", OUT, b.length, "bytes"); });
