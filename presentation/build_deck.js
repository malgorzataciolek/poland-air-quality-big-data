// Builds presentation/warsaw_air_presentation.pptx. Run: npm install pptxgenjs react react-dom react-icons sharp qrcode; set PPTX_SKILL (apply_theme.js) and NODE_PATH; node presentation/build_deck.js <out.pptx> presentation/deck_data.json presentation/map_stations.png
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const QRCode = require("qrcode");
const fa = require("react-icons/fa");
const { applyTheme } = require(process.env.PPTX_SKILL + "/scripts/apply_theme.js");

const [OUT, DATA, MAP] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const URL = "https://warszawa-bieganie.streamlit.app";

const THEME = {
  name: "Warsaw Air",
  headFontFace: "Segoe UI",
  bodyFontFace: "Segoe UI",
  colors: {
    dk1: "0F172A", lt1: "FFFFFF", dk2: "475569", lt2: "F1F5F9",
    accent1: "0284C7", accent2: "F59E0B", accent3: "10B981", accent4: "F43F5E",
    accent5: "6366F1", accent6: "14B8A6", hlink: "0284C7", folHlink: "64748B",
  },
};
const HEX = THEME.colors;
const BRONZE = "C2773E", SILVER = "64748B", GOLD = "CA9A06", MUTED = "94A3B8", GRID = "E2E8F0";

// gradient backgrounds (pptxgenjs has no gradient fills): sky to indigo
async function gradient(from, to) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#${from}"/><stop offset="1" stop-color="#${to}"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#g)"/></svg>`;
  return "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64");
}

async function icon(Icon, color = "FFFFFF") {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Icon, { color: "#" + color, size: 256 }));
  const png = await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer();
  return "image/png;base64," + png.toString("base64");
}

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE";            // 13.333 x 7.5 in
  pres.title = "When to run and air your flat in Warsaw";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;

  // ---------- layouts ----------
  pres.defineSlideMaster({
    title: "TITLE_DARK", background: { data: await gradient("0369A1", "4338CA") },
    objects: [{ placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.3, w: 8.2, h: 1.9, fontSize: 44, bold: true, color: C.background1, valign: "bottom", align: "left", margin: 0 }, text: "" } }],
  });
  pres.defineSlideMaster({
    title: "CONTENT", background: { color: C.background1 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.8, fontSize: 32, bold: true, color: C.text1, valign: "middle", align: "left", margin: 0 }, text: "" } },
    ],
    slideNumber: { x: 12.3, y: 7.0, w: 0.45, h: 0.3, fontSize: 10, color: "94A3B8", align: "right" },
  });
  pres.defineSlideMaster({
    title: "CONTENT_DARK", background: { data: await gradient("0369A1", "4338CA") },
    objects: [{ placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.8, fontSize: 32, bold: true, color: C.background1, valign: "middle", align: "left", margin: 0 }, text: "" } }],
    slideNumber: { x: 12.3, y: 7.0, w: 0.45, h: 0.3, fontSize: 10, color: C.background1, align: "right" },
  });

  const ic = {
    wind: await icon(fa.FaWind), sun: await icon(fa.FaSun), tree: await icon(fa.FaTree), run: await icon(fa.FaRunning),
    tower: await icon(fa.FaBroadcastTower), pin: await icon(fa.FaMapMarkerAlt), cloud: await icon(fa.FaCloudSun),
    db: await icon(fa.FaDatabase), layers: await icon(fa.FaLayerGroup), check: await icon(fa.FaCheckCircle), coins: await icon(fa.FaCoins),
    windBig: await icon(fa.FaWind, "FFFFFF"),
  };
  const circleIcon = (slide, img, x, y, d, fill, name) => {
    slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill }, objectName: name + " circle" });
    slide.addImage({ data: img, x: x + d * 0.24, y: y + d * 0.24, w: d * 0.52, h: d * 0.52, objectName: name + " icon", altText: name });
  };

  // ---------- 1. title ----------
  pres.addSection({ title: "Opening" });
  let s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Opening" });
  s.addText([{ text: "When to run and air", options: { breakLine: true } }, { text: "your flat in Warsaw" }], { placeholder: "title" });
  s.addText("58.7 million air quality measurements from 2017 to 2023", { x: 0.8, y: 4.35, w: 8.2, h: 0.5, fontSize: 20, color: "E0F2FE", margin: 0, isTextBox: true, objectName: "subtitle" });
  s.addShape(pres.shapes.OVAL, { x: 9.55, y: 1.65, w: 3.2, h: 3.2, fill: { color: C.background1, transparency: 82 }, line: { color: C.background1, transparency: 60, width: 1.5 }, objectName: "wind circle" });
  s.addImage({ data: ic.windBig, x: 10.25, y: 2.35, w: 1.8, h: 1.8, objectName: "wind icon", altText: "wind" });
  s.addNotes("Every student in Warsaw decides every day when to go for a run and when to open the window. We used seven years of official air quality data to answer that question.");

  // ---------- 2. data sources ----------
  pres.addSection({ title: "Data and pipeline" });
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Data and pipeline" });
  s.addText("Where the data comes from", { placeholder: "title" });
  const mapMeta = await sharp(MAP).metadata();
  const mapH = 4.75, mapW = mapH * mapMeta.width / mapMeta.height;
  s.addImage({ path: MAP, x: 0.6 + (5.3 - mapW) / 2, y: 1.3, w: mapW, h: mapH, objectName: "station map", altText: "Map of Polish air quality stations, Warsaw highlighted" });
  s.addText([
    { text: `${data.stations_total} stations measured in 2017 to 2023, `, options: { color: C.text2 } },
    { text: `${data.stations_warsaw} of them in Warsaw`, options: { color: C.accent1, bold: true } },
  ], { x: 0.6, y: 6.15, w: 5.3, h: 0.35, fontSize: 12, align: "center", margin: 0, isTextBox: true, objectName: "map caption" });
  const sources = [
    [ic.tower, C.accent1, "GIOŚ measurements", "207 yearly files, 60 pollutants, hourly and daily averages, 2017 to 2023"],
    [ic.pin, C.accent5, "Station list", "1,116 stations with type, location and 296 old station codes"],
    [ic.cloud, C.accent6, "Daily weather", "138 places around Warsaw and Kraków, 10.7 million rows, 2019 to 2024"],
  ];
  sources.forEach(([img, col, head, body], i) => {
    const y = 1.35 + i * 1.6;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.3, y, w: 6.4, h: 1.4, rectRadius: 0.12, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: head + " card" });
    circleIcon(s, img, 6.55, y + 0.3, 0.8, col, head);
    s.addText(head, { x: 7.6, y: y + 0.18, w: 4.9, h: 0.45, fontSize: 19, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: head + " title" });
    s.addText(body, { x: 7.6, y: y + 0.62, w: 4.9, h: 0.62, fontSize: 14, color: C.text2, margin: 0, valign: "top", isTextBox: true, objectName: head + " text" });
  });
  s.addText("Source: Chief Inspectorate of Environmental Protection (GIOŚ), via Kaggle, licence Apache 2.0", { x: 6.3, y: 6.2, w: 6.4, h: 0.3, fontSize: 11, italic: true, color: C.text2, margin: 0, isTextBox: true, objectName: "source note" });
  s.addNotes("The measurements come from the official Polish monitoring network, GIOŚ, published on Kaggle. Every orange dot is a Warsaw station. The files are wide: one column per station, and every year has different stations, which is our main data engineering challenge.");

  // ---------- 3. pipeline ----------
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Data and pipeline" });
  s.addText("From raw files to answers", { placeholder: "title" });
  const zone = (text, x, w) => s.addText(text, { x, y: 1.3, w, h: 0.3, fontSize: 12, bold: true, color: C.text2, charSpacing: 1.5, margin: 0, isTextBox: true, objectName: text + " zone" });
  zone("SOURCES", 0.6, 1.8); zone("GOOGLE CLOUD: BUCKET, SPARK AND BIGQUERY", 2.9, 7.3); zone("CONSUMPTION", 10.7, 2.03);
  const arrow = (x1, x2, y, name) => s.addShape(pres.shapes.LINE, { x: x1, y, w: x2 - x1, h: 0, line: { color: MUTED, width: 1.75, endArrowType: "triangle" }, objectName: name });
  const card = (x, w, y, h, head, headFill, headText, lines, name) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: C.background2 }, line: { color: GRID, width: 0.75 }, objectName: name + " card" });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.55, rectRadius: 0.1, fill: { color: headFill }, line: { color: headFill }, objectName: name + " header" });
    s.addText(head, { x: x + 0.12, y, w: w - 0.24, h: 0.55, fontSize: 16, bold: true, color: headText, valign: "middle", margin: 0, isTextBox: true, objectName: name + " name" });
    s.addText(lines, { x: x + 0.12, y: y + 0.65, w: w - 0.24, h: h - 0.75, fontSize: 14, color: C.text1, valign: "top", margin: 0, paraSpaceAfter: 5, isTextBox: true, objectName: name + " text" });
  };
  const L = (text, o = {}) => ({ text, options: { breakLine: true, ...o } });
  card(0.6, 1.8, 1.7, 3.0, "Kaggle files", C.text1, C.background1, [
    L("210 CSV files", { bold: true }), L("3.6 GB"), L("wide tables, one column per station", { color: C.text2 }), { text: "Python streams them into the bucket, by year", options: { color: C.text2, italic: true } }], "sources");
  arrow(2.45, 2.85, 3.2, "arrow to bronze");
  card(2.9, 2.2, 1.7, 3.0, "Bronze", BRONZE, C.background1, [
    L("raw lines, stations, weather", { color: C.text2 }), L("726,927 lines", { bold: true, fontSize: 15 }), { text: "as it arrived, plus source file and load time", options: { italic: true, color: C.text2 } }], "bronze");
  arrow(5.12, 5.38, 3.2, "arrow to silver");
  card(5.4, 2.2, 1.7, 3.0, "Silver", SILVER, C.background1, [
    L("measurements, stations, weather", { color: C.text2 }), L("58.7 M rows", { bold: true, fontSize: 15 }), { text: "long format, real types, one code per station, partitioned by month", options: { italic: true, color: C.text2 } }], "silver");
  arrow(7.62, 7.88, 3.2, "arrow to gold");
  card(7.9, 2.3, 1.7, 3.0, "Gold", GOLD, C.background1, [
    L("facts and dimensions", { color: C.text2 }), L("star schema", { bold: true, fontSize: 15 }), { text: "4.1 M station days with WHO and EU norms and heating season", options: { italic: true, color: C.text2 } }], "gold");
  arrow(10.25, 10.65, 3.2, "arrow to dashboard");
  card(10.7, 2.03, 1.7, 1.4, "Dashboard", C.accent1, C.background1, [{ text: "Streamlit, public link", options: { color: C.text2 } }], "dashboard");
  card(10.7, 2.03, 3.3, 1.4, "Paper", C.accent1, C.background1, [{ text: "2 pages, methodology", options: { color: C.text2 } }], "paper");
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 2.9, y: 4.95, w: 7.3, h: 0.8, rectRadius: 0.1, fill: { color: C.accent1, transparency: 85 }, line: { color: C.accent1, width: 1 }, objectName: "semantic layer band" });
  s.addText([{ text: "Semantic layer  ", options: { bold: true, color: C.accent1 } }, { text: "smog day, typical level and WHO share, each defined once", options: { color: C.text1 } }],
    { x: 3.05, y: 4.95, w: 7.0, h: 0.8, fontSize: 15, valign: "middle", margin: 0, isTextBox: true, objectName: "semantic layer text" });
  const eng = (text, x, w) => s.addText(text, { x, y: 6.0, w, h: 0.35, fontSize: 13, color: C.text2, align: "center", margin: 0, isTextBox: true, objectName: text });
  eng("Python", 0.6, 1.8); eng("PySpark on Dataproc Serverless", 2.9, 4.7); eng("SQL in BigQuery", 7.9, 2.3); eng("Python, Streamlit", 10.7, 2.03);
  s.addNotes("This is the medallion architecture from class. Bronze keeps the files exactly as they arrived. Silver is the heavy step: Spark turns every wide file into one row per station, pollutant and hour, 58.7 million rows. Gold is a star schema built in SQL. The semantic layer writes each business definition once, so the paper, the slides and the dashboard show the same numbers.");

  // ---------- 4. big data under the hood ----------
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Data and pipeline" });
  s.addText("Big data under the hood", { placeholder: "title" });
  const stats = [
    [ic.db, C.accent1, "58.7 M", "measurements", "reshaped from 207 wide files with Spark"],
    [ic.layers, C.accent2, "16 MB", "instead of 779 MB", "one month of PM2.5, thanks to 84 monthly partitions"],
    [ic.check, C.accent3, "0", "values lost", "CHECK queries at every layer, 207 of 207 files loaded"],
    [ic.coins, C.accent5, "1 USD", "of cloud credits", "Spark runs in Google Cloud, no Java on the laptop"],
  ];
  stats.forEach(([img, col, big, label, detail], i) => {
    const x = 0.6 + i * 3.08;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.5, w: 2.85, h: 4.3, rectRadius: 0.12, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: label + " card" });
    circleIcon(s, img, x + 0.3, 1.9, 0.85, col, label);
    s.addText(big, { x: x + 0.3, y: 3.05, w: 2.4, h: 1.0, fontSize: 50, bold: true, color: col, margin: 0, isTextBox: true, objectName: label + " number" });
    s.addText(label, { x: x + 0.3, y: 4.15, w: 2.4, h: 0.45, fontSize: 19, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: label + " label" });
    s.addText(detail, { x: x + 0.3, y: 4.7, w: 2.35, h: 1.0, fontSize: 15, color: C.text2, valign: "top", margin: 0, isTextBox: true, objectName: label + " detail" });
  });
  s.addNotes("Some numbers behind the scenes. Partitioning by month means a question about one month reads 16 megabytes instead of almost 800. Every layer ends with checks that the numbers add up. The whole project cost about one dollar of Google Cloud credits.");

  // ---------- 5. hours ----------
  pres.addSection({ title: "Results" });
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Results" });
  s.addText("Evenings and busy roads are the worst", { placeholder: "title" });
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
  const H = data.hours;
  s.addChart(pres.charts.LINE, [
    { name: "winter, parks", labels: hours, values: H.winter_background },
    { name: "winter, busy roads", labels: hours, values: H.winter_traffic },
    { name: "summer, parks", labels: hours, values: H.summer_background },
    { name: "summer, busy roads", labels: hours, values: H.summer_traffic },
    { name: "WHO guideline", labels: hours, values: hours.map(() => 100) },
  ], {
    x: 0.5, y: 1.3, w: 8.9, h: 5.4, chartColors: [HEX.accent1, "7DD3FC", HEX.accent2, "FCD34D", "94A3B8"],
    lineSize: 2.5, lineDataSymbol: "none", showLegend: true, legendPos: "b", legendFontSize: 12, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    catAxisLabelColor: HEX.dk2, valAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 11, valAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
    valGridLine: { color: GRID, size: 0.75 }, catGridLine: { style: "none" }, valAxisMinVal: 0, valAxisMaxVal: 250, valAxisMajorUnit: 50,
    showValAxisTitle: true, valAxisTitle: "% of WHO guideline", valAxisTitleFontSize: 12, valAxisTitleColor: HEX.dk2, valAxisTitleFontFace: "+mn-lt",
    showCatAxisTitle: true, catAxisTitle: "hour of the day", catAxisTitleFontSize: 12, catAxisTitleColor: HEX.dk2, catAxisTitleFontFace: "+mn-lt",
    showTitle: false, objectName: "hourly index chart",
  });
  const callout = (y, fill, big, text, name) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.7, y, w: 3.03, h: 1.6, rectRadius: 0.12, fill: { color: fill, transparency: 85 }, line: { color: fill, width: 1 }, objectName: name + " card" });
    s.addText(big, { x: 9.9, y: y + 0.15, w: 2.7, h: 0.6, fontSize: 26, bold: true, color: fill, margin: 0, isTextBox: true, objectName: name + " time" });
    s.addText(text, { x: 9.9, y: y + 0.78, w: 2.7, h: 0.7, fontSize: 14, color: C.text1, valign: "top", margin: 0, isTextBox: true, objectName: name + " text" });
  };
  callout(1.45, C.accent3, "13:00 to 15:00", "best 2 hours in winter, parks: 112% of WHO", "best");
  callout(3.25, C.accent4, "20:00 to 22:00", "worst 2 hours in winter, parks: 176% of WHO", "worst");
  callout(5.05, C.accent1, "2 x more NO2", "next to busy roads than in parks: 42.7 vs 20.6 µg/m³", "roads");
  s.addNotes("Each line shows, hour by hour, how close the air gets to the WHO guideline: 100 percent means exactly at the guideline, and the worst pollutant decides. In winter the evening is the worst because people heat their homes. Next to busy roads traffic adds nitrogen dioxide all day.");

  // ---------- 6. wind and trend ----------
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Results" });
  s.addText("Calm days bring smog and winters got cleaner", { placeholder: "title" });
  const chartBase = {
    catAxisLabelColor: HEX.dk2, valAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 12, valAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
    valGridLine: { color: GRID, size: 0.75 }, catGridLine: { style: "none" }, showLegend: false,
    showValue: true, dataLabelPosition: "outEnd", dataLabelColor: HEX.dk1, dataLabelFontSize: 14, dataLabelFontBold: true, dataLabelFontFace: "+mn-lt",
    showTitle: true, titleFontSize: 14, titleColor: HEX.dk1, titleFontFace: "+mn-lt", barGapWidthPct: 60,
  };
  s.addChart(pres.charts.BAR, [{ name: "days above WHO", labels: data.wind.map(w => `${w.name}, ${w.range}`), values: data.wind.map(w => w.pct) }], {
    ...chartBase, x: 0.5, y: 1.3, w: 6.0, h: 4.6, barDir: "col", chartColors: [HEX.accent4, HEX.accent2, HEX.accent3],
    title: "Winter days above the WHO PM2.5 guideline (%)", valAxisMinVal: 0, valAxisMaxVal: 100, valAxisMajorUnit: 25, dataLabelFormatCode: '0"%"', objectName: "wind chart",
  });
  const seasons = Object.keys(data.smog_seasons);
  s.addChart(pres.charts.BAR, [{ name: "smog days", labels: seasons, values: seasons.map(k => data.smog_seasons[k]) }], {
    ...chartBase, x: 6.85, y: 1.3, w: 6.0, h: 4.6, barDir: "col", chartColors: [HEX.accent1],
    title: "PM10 smog days per heating season in Warsaw", valAxisMinVal: 0, valAxisMaxVal: 50, valAxisMajorUnit: 10, objectName: "smog days chart",
  });
  s.addText([
    { text: "Checked on the same stations every year: ", options: { bold: true } },
    { text: "PM10 fell from 27.7 to 20.9 µg/m³, so the drop is real and not an effect of new stations.", options: {} },
  ], { x: 0.6, y: 6.15, w: 12.1, h: 0.45, fontSize: 14, color: C.text1, margin: 0, isTextBox: true, objectName: "robustness note" });
  s.addNotes("Wind matters more than frost: on calm winter days 91 percent of days break the WHO guideline, on windy days only 21. And it is getting better: Warsaw had 42 smog days in the winter of 2017 and 2018 and only 5 in 2022 and 2023. We checked this on the same stations, so it is not caused by the network growing.");

  // ---------- 7. recommendation ----------
  pres.addSection({ title: "Recommendation" });
  s = pres.addSlide({ masterName: "CONTENT_DARK", sectionTitle: "Recommendation" });
  s.addText("What we recommend", { placeholder: "title" });
  s.addText("We found evening smog, traffic peaks and calm day spikes, so we recommend:", { x: 0.6, y: 1.3, w: 12.1, h: 0.5, fontSize: 18, color: "E0F2FE", margin: 0, isTextBox: true, objectName: "lead" });
  const recs = [
    [await icon(fa.FaSun, HEX.accent2), C.background1, "Go out at midday in winter", "13:00 to 15:00 is the cleanest window, after 19:00 the worst"],
    [await icon(fa.FaTree, HEX.accent3), C.background1, "Choose parks over main roads", "half the NO2 of busy streets"],
    [await icon(fa.FaWind, HEX.accent1), C.background1, "Train indoors on calm days", "9 in 10 calm winter days break the WHO PM2.5 guideline"],
    [await icon(fa.FaRunning, HEX.accent4), C.background1, "Run in the morning in summer", "08:00 to 10:00 is the cleanest, traffic peaks in the evening"],
  ];
  recs.forEach(([img, col, head, body], i) => {
    const x = 0.6 + (i % 2) * 6.25, y = 2.15 + Math.floor(i / 2) * 2.25;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 5.85, h: 1.95, rectRadius: 0.12, fill: { color: C.background1, transparency: 86 }, line: { color: C.background1, transparency: 70, width: 1 }, objectName: head + " card" });
    circleIcon(s, img, x + 0.3, y + 0.55, 0.85, col, head);
    s.addText(head, { x: x + 1.4, y: y + 0.35, w: 4.25, h: 0.55, fontSize: 21, bold: true, color: C.background1, margin: 0, isTextBox: true, objectName: head + " title" });
    s.addText(body, { x: x + 1.4, y: y + 0.95, w: 4.25, h: 0.8, fontSize: 15, color: "E0F2FE", valign: "top", margin: 0, isTextBox: true, objectName: head + " text" });
  });
  s.addNotes("So our recommendation for students: in winter go out around midday, never in the evening. Pick parks over main roads. On calm, cold days move the workout indoors. In summer run in the morning.");

  // ---------- 8. live dashboard ----------
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Recommendation" });
  s.addText("See it live", { placeholder: "title" });
  s.addText("Our dashboard answers it for your own situation", { x: 0.6, y: 1.35, w: 7.2, h: 0.5, fontSize: 20, color: C.text2, margin: 0, isTextBox: true, objectName: "lead" });
  const steps = [["1", "Pick the season or a month"], ["2", "Choose where you run or live"], ["3", "Set the hours you can go out"]];
  steps.forEach(([n, text], i) => {
    const y = 2.3 + i * 1.15;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y, w: 0.75, h: 0.75, fill: { color: C.accent1 }, line: { color: C.accent1 }, objectName: "step " + n + " circle" });
    s.addText(n, { x: 0.6, y, w: 0.75, h: 0.75, fontSize: 22, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: "step " + n + " number" });
    s.addText(text, { x: 1.6, y, w: 6.0, h: 0.75, fontSize: 20, color: C.text1, valign: "middle", margin: 0, isTextBox: true, objectName: "step " + n + " text" });
  });
  s.addText(URL.replace("https://", ""), { x: 0.6, y: 5.95, w: 7.2, h: 0.5, fontSize: 22, bold: true, color: C.accent1, margin: 0, isTextBox: true, hyperlink: { url: URL }, objectName: "dashboard link" });
  const qr = await QRCode.toBuffer(URL, { margin: 1, width: 900, color: { dark: "#" + HEX.dk1, light: "#FFFFFF" } });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.55, y: 1.35, w: 4.15, h: 4.95, rectRadius: 0.12, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: "qr card" });
  s.addImage({ data: "image/png;base64," + qr.toString("base64"), x: 8.9, y: 1.6, w: 3.45, h: 3.45, objectName: "qr code", altText: "QR code to the dashboard" });
  s.addText("Scan to open on your phone", { x: 8.55, y: 5.3, w: 4.15, h: 0.5, fontSize: 16, color: C.text1, align: "center", margin: 0, isTextBox: true, objectName: "qr caption" });
  s.addNotes("Now let us show the dashboard live. Scan the code to follow on your phone.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("written", OUT);
})();
