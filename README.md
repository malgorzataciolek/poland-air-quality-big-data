# Poland Air Quality — Big Data Analytics project

Big Data Analytics, University of Warsaw, winter semester 2026/2027.

**Question:** when and where is it best to run and to air your flat in Warsaw?

| What | Where |
|---|---|
| Dashboard (Streamlit) | https://warszawa-bieganie.streamlit.app · code: `dashboard/app.py` |
| 2-page paper | `paper.docx` (edit) · `paper.pdf` (submit) |
| Presentation | `warsaw_air_presentation.pptx` (edit, speaker notes inside) · `warsaw_air_presentation.pdf` |
| Pipeline notebooks | `notebooks/01_bronze` → `02_silver` → `03_gold` → `04_semantic_layer` → `05_dashboard_data` |

### Working on the dashboard

1. `git clone https://github.com/malgorzataciolek/poland-air-quality-big-data.git`
2. `pip install -r dashboard/requirements.txt`
3. `streamlit run dashboard/app.py` → opens at http://localhost:8501, reloads on every save
4. Work on a branch and open a pull request: every push to `main` redeploys the live app within 1-2 minutes.

Texts, charts, colours and filters need only `dashboard/app.py`: the data is in `dashboard/data/`. New data (another pollutant or city) needs notebook 05, which reads BigQuery (Google Cloud access needed).

## Dataset

[Poland Air Quality Dataset (2017-2023) + weather](https://www.kaggle.com/datasets/wisekinder/poland-air-quality-monitoring-dataset-2017-2023) on Kaggle. Licence: Apache 2.0. The measurements come from GIOŚ, the Polish Chief Inspectorate of Environmental Protection.

| Part | Files | Size | Format |
|---|---|---|---|
| Yearly measurements `2017/` … `2023/` | 207 | ~420 MB | Wide CSV: `Time` + one column per station (`<StationCode>-<Pollutant>-<1g/24g>`) |
| `joint_data_2017-2023/` | 34 | ~500 MB | The same data, years concatenated per pollutant. Duplicates the yearly files: load only one of the two |
| `stations_metadata.csv` | 1 | 0.2 MB | Station code, old code, start/end dates, type (traffic/background/industrial), area, voivodeship, city, lat/long. `;`-separated |
| `stations_metadata2.csv` | 1 | 1 MB | Measurement positions: station × pollutant × averaging period, start/end dates |
| `weather_history_day_poland(Warsaw, Cracow).csv` | 1 | 3.16 GB | Daily weather per postal code in 138 places around Warsaw and Kraków, **2019-01-01 to 2024-08-20** (no 2017-2018), 10.7 M rows (temperature, humidity, pressure, wind, precipitation, ...) |

`1g` = hourly average, `24g` = daily average.

## Bronze (loaded 2026-12-11)

| Table | Rows |
|---|---|
| `bronze.raw_measurement_lines` | 726,927 lines from 207 yearly files |
| `bronze.raw_stations` | 1,116 |
| `bronze.raw_measurement_positions` | 5,648 |
| `bronze.raw_weather_daily` | 10,719,154 |

## Silver (built 2026-12-11)

| Table | Rows | Storage |
|---|---|---|
| `silver.measurements` | 58,669,052 | partitioned by month (`measurement_date`), clustered by pollutant, averaging, station |
| `silver.stations` | 1,115 | |
| `silver.weather_daily` | 10,719,154 | partitioned by month (`date`), clustered by place, postal code |

Not in silver, on purpose: deposition files (monthly, different measurement) and `2021_BaP(PM10)_24g.csv` / `2023_Depozycja_1m.csv`, whose headers have no station codes. 3 station codes measure but are missing in the GIOŚ station list.

## Gold (built 2026-12-11): star schema

| Table | Rows | Notes |
|---|---|---|
| `gold.fact_measurement` | 58,669,052 | partitioned by month, clustered by pollutant, averaging, station |
| `gold.fact_daily_air_quality` | 4,093,620 | valid day = 24h sample or >= 18 hourly values |
| `gold.fact_weather_daily` | 284,142 | mean over postal codes per place |
| `gold.dim_station` | 1,118 | incl. 3 stations missing in the GIOŚ list; `weather_place` for the Warsaw and Kraków regions |
| `gold.dim_pollutant` | 60 | units, WHO 2021 and EU norms |
| `gold.dim_date` | 2,789 | incl. heating season (Oct-Mar) |

First result (test question): average number of PM10 smog days (daily mean > 50 ug/m3) per station in the heating season fell in **Kraków from 79.5 (2017/18) to 25.7 (2022/23)** and in **Warsaw from 43.0 to 8.5**.

## Semantic layer

One definition per business term, so the paper, the presentation and every analysis use the same numbers.


- `semantic/metrics.yaml`: business definitions written once (smog day, typical level, WHO exceedance, active station, last heating season), same structure as a Databricks metric view.
- BigQuery views `semantic.station_days`, `semantic.city_days`, `semantic.station_hours`, `semantic.station_years`.

## Dashboard: when and where to run and air your flat in Warsaw

`dashboard/app.py` (Streamlit) reads only the small extracts in `dashboard/data/` (261 KB, built by notebook 05), so anyone with the link can open it: no Google Cloud account, no keys, no cost per view.

Run locally: `streamlit run dashboard/app.py`

What it shows (Warsaw, 2017-2023):
- **When**: best and worst hours per season or month, air quality index = level / WHO 2021 guideline, worst pollutant decides.
- **Where**: traffic vs background stations, map of stations.
- **Weather**: share of winter days above the WHO PM2.5 guideline by temperature and wind.
- **Trend**: smog days per heating season; same stations vs all stations.

## How to run

1. `gcloud auth application-default login`
2. `python -m venv .venv` and `.venv\Scripts\pip install -r requirements.txt`
3. Open the notebooks in VS Code with the `.venv` kernel and run them in order. The first Spark start asks once for Dataproc permission (see the setup cell).

## Architecture (as in classes 2-5): local + Google Cloud

We do **not** use Databricks. The code is Python, SQL and PySpark only:

- **Locally**: the notebooks run on your laptop in VS Code / Jupyter (`.venv`, `pip install -r requirements.txt`). No Java needed.
- **Google Cloud** (project `big-data-project-517116`, region `europe-central2`, Warsaw) does the heavy work:
  Cloud Storage bucket for raw files, **BigQuery** for the bronze / silver / gold tables and SQL, and **Dataproc Serverless** for Spark (the notebook connects to it through Spark Connect, so Spark runs in the cloud, not on the laptop).

The notebooks follow the class notebooks (Class 4: Spark, silver and gold; Class 5: semantic layer): same structure, same bronze rules (`source_file`, `loaded_at`), same CHECK cells. Only the platform changed: bucket instead of a Volume, BigQuery instead of Unity Catalog tables.

| Notebook | Layer | Engine |
|---|---|---|
| `notebooks/01_bronze.ipynb` | Kaggle -> bucket -> bronze tables | Python + PySpark |
| `notebooks/02_silver.ipynb` | bronze -> silver (wide -> long, types, station codes) | PySpark + Spark SQL |
| `notebooks/03_gold.ipynb` | silver -> gold star schema | SQL (BigQuery) |
| `notebooks/04_semantic_layer.ipynb` | semantic views + metric definitions | SQL + Python |
| `notebooks/05_dashboard_data.ipynb` | small extracts for the dashboard, through the semantic layer | SQL + Python |
| `dashboard/app.py` | Streamlit dashboard: when and where to run and air your flat in Warsaw | Python |

```
Kaggle files -> GCS bucket (raw_files/measurements/year=YYYY/) -> BRONZE (1:1 + source_file, loaded_at)
             -> SILVER (unpivoted to long format, typed, deduplicated, unified codes)
             -> GOLD (star schema) -> semantic layer (metric definitions in BigQuery) -> analyses and dashboard -> recommendation
```

Planned gold model:

- `fact_measurement`: one row per station × pollutant × hour (or day)
- `dim_station`: city, voivodeship, station type, area, lat/long
- `dim_pollutant`: code, name, unit, WHO/EU limit values
- `dim_date` (+ hour), `fact_weather_daily` (around Warsaw and Kraków, 2019 onwards)
