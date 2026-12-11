"""When and where to run and air your flat in Warsaw — Streamlit dashboard.

Reads the small extracts in dashboard/data/ (built by notebooks/05_dashboard_data.ipynb from the
gold layer through the semantic layer). No connection to Google Cloud is needed to view it.
Run locally:  streamlit run dashboard/app.py
"""
from pathlib import Path

import pandas as pd
import plotly.express as px
import pydeck as pdk
import streamlit as st

DATA = Path(__file__).parent / "data"
POLLUTANTS = ["PM2.5", "PM10", "NO2", "O3"]
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
SEASONS = {
    "Winter (heating season, Oct-Mar)": [10, 11, 12, 1, 2, 3],
    "Summer (Apr-Sep)": [4, 5, 6, 7, 8, 9],
    **{name: [i + 1] for i, name in enumerate(MONTHS)},
}
STATION_TYPES = {
    "Parks and housing estates (background stations)": "background",
    "Next to busy roads (traffic stations)": "traffic",
}

st.set_page_config(page_title="Run & air in Warsaw", page_icon="🏃", layout="wide")


@st.cache_data
def load():
    hourly = pd.read_parquet(DATA / "hourly.parquet")
    city_days = pd.read_parquet(DATA / "city_days.parquet")
    stations = pd.read_parquet(DATA / "stations.parquet")
    station_years = pd.read_parquet(DATA / "station_years.parquet")
    pollutants = pd.read_parquet(DATA / "pollutants.parquet").set_index("pollutant")
    return hourly, city_days, stations, station_years, pollutants


hourly, city_days, stations, station_years, pollutants = load()

# The reference for each pollutant: WHO 2021 24-hour guideline, for ozone the 8-hour guideline
WHO = pollutants["who_24h"].fillna(pollutants["who_8h"]).to_dict()


WINDOW = 2   # hours: about the time of a run


def window_label(start):
    return f"{int(start):02d}:00-{(int(start) + WINDOW) % 24:02d}:00"


def weighted_profile(df, by):
    """Combine years and months with a weighted mean: a mean based on more hourly values counts more."""
    df = df.assign(total=df["mean_hourly_level"] * df["hourly_values"])
    out = df.groupby(by, as_index=False)[["total", "hourly_values"]].sum()
    out["level"] = out["total"] / out["hourly_values"]
    return out.drop(columns="total")


def index_color(pct):
    """Green -> yellow -> red for 50% -> 100% -> 150% of the WHO guideline, as [r, g, b, alpha]."""
    t = min(max((pct - 50) / 100, 0), 1)
    r, g = (int(510 * t), 190) if t < 0.5 else (255, int(190 * (2 - 2 * t)))
    return [min(r, 255), g, 60, 220]


def with_ozone(df, station_type):
    """Ozone is measured only at background stations; it is similar across the city, so traffic views use it too."""
    rows = df[df["station_type"] == station_type]
    if station_type != "background":
        rows = pd.concat([rows, df[(df["station_type"] == "background") & (df["pollutant"] == "O3")]])
    return rows


# ---------- sidebar ----------
st.sidebar.header("Your situation")
season = st.sidebar.selectbox("When?", list(SEASONS), index=0)
place = st.sidebar.radio("Where do you run / live?", list(STATION_TYPES))
chosen = st.sidebar.multiselect("Pollutants", POLLUTANTS, default=POLLUTANTS,
                                help="PM2.5 and PM10: dust, mostly from heating and traffic. NO2: traffic. O3: ozone, from sunlight.")
years = st.sidebar.slider("Years", 2017, 2023, (2019, 2023))
awake = st.sidebar.slider("Hours you can go out", 0, 24, (6, 22), help="Best and worst hours are picked only from this range")
st.sidebar.caption("Data: GIOŚ air quality measurements (2017–2023; 58.7M readings) and weather records (2019–2023). These show historical patterns, not real-time air quality — check the GIOŚ app before heading out for a run on cold, windless winter days.")

if not chosen:
    st.warning("Choose at least one pollutant.")
    st.stop()

station_type = STATION_TYPES[place]
months = SEASONS[season]
base = with_ozone(hourly[hourly["year"].between(*years) & hourly["pollutant"].isin(chosen)], station_type)

st.title("Where to Run and When to Air Out Your Apartment in Warsaw")
st.caption("Air quality index shows pollutant levels as a percentage of WHO 2021 daily guidelines (8-hour for ozone) — 100% means reaching the recommended limit. "
           "Each hour is rated by its worst pollutant.")

tab_when, tab_where, tab_weather, tab_trend, tab_about = st.tabs(
    ["⏰ When", "📍 Where", "🌡️ Weather", "📉 Is it getting better?", "ℹ️ About"])

# ---------- WHEN ----------
with tab_when:
    profile = weighted_profile(base[base["month_of_year"].isin(months)], ["pollutant", "hour_of_day"])
    profile["index_pct"] = 100 * profile["level"] / profile["pollutant"].map(WHO)
    worst = profile.groupby("hour_of_day", as_index=False)["index_pct"].max()      # the worst pollutant decides
    worst = worst[worst["hour_of_day"].between(awake[0], awake[1] - 1)].set_index("hour_of_day")["index_pct"]
    # Windows of WINDOW hours in a row inside the chosen range, scored by their mean index
    windows = {h: worst.loc[h:h + WINDOW - 1].mean() for h in worst.index if h + WINDOW - 1 in worst.index}

    c1, c2, c3 = st.columns(3)
    if windows:
        best_start, worst_start = min(windows, key=windows.get), max(windows, key=windows.get)
        c1.metric(f"Best {WINDOW} hours", window_label(best_start), f"{windows[best_start]:.0f}% of WHO", delta_color="off")
        c2.metric(f"Worst {WINDOW} hours", window_label(worst_start), f"{windows[worst_start]:.0f}% of WHO", delta_color="off")
    else:
        c1.info(f"Choose at least {WINDOW} hours in the sidebar.")
    in_range = profile[profile["hour_of_day"].between(awake[0], awake[1] - 1)]
    worst_pollutant = in_range.loc[in_range["index_pct"].idxmax(), "pollutant"]
    c3.metric("Main problem", worst_pollutant, help="The pollutant with the highest index in the worst hour")

    st.caption(f"Best / worst {WINDOW} hours show the cleanest and most polluted consecutive "
               f"{WINDOW}-hour windows between {awake[0]:02d}:00 and {awake[1]:02d}:00 (adjustable in the sidebar).")

    st.subheader(f"Hour by hour: {season}")
    fig = px.line(profile.sort_values("hour_of_day"), x="hour_of_day", y="index_pct", color="pollutant",
                  labels={"index_pct": "% of WHO guideline", "hour_of_day": "hour of the day"}, markers=True)
    fig.update_xaxes(tickmode="array", tickvals=list(range(24)), ticktext=[f"{h:02d}" for h in range(24)], range=[-0.5, 23.5])
    for x0, x1 in [(-0.5, awake[0] - 0.5), (awake[1] - 0.5, 23.5)]:      # hours you cannot go out: greyed out
        if x1 > x0:
            fig.add_vrect(x0=x0, x1=x1, fillcolor="grey", opacity=0.25, line_width=0)
    fig.add_hline(y=100, line_dash="dot", annotation_text="WHO guideline")
    st.plotly_chart(fig, width="stretch")

    st.subheader("Every month at a glance")
    st.caption("Air quality index of the worst pollutant, by month and hour.")
    grid = weighted_profile(base, ["pollutant", "month_of_year", "hour_of_day"])
    grid["index_pct"] = 100 * grid["level"] / grid["pollutant"].map(WHO)
    grid = grid.groupby(["month_of_year", "hour_of_day"], as_index=False)["index_pct"].max()
    grid = grid[grid["hour_of_day"].between(awake[0], awake[1] - 1)]
    heat = grid.pivot(index="month_of_year", columns="hour_of_day", values="index_pct")
    fig = px.imshow(heat.values, x=[f"{h:02d}" for h in heat.columns], y=[MONTHS[m - 1] for m in heat.index],
                    color_continuous_scale="RdYlGn_r", aspect="auto",
                    labels={"x": "hour of the day", "y": "", "color": "% of WHO"})
    st.plotly_chart(fig, width="stretch")

# ---------- WHERE ----------
with tab_where:
    st.subheader("Next to a road or in a park?")
    by_type = weighted_profile(
        hourly[hourly["year"].between(*years) & hourly["month_of_year"].isin(months) & hourly["pollutant"].isin(chosen)],
        ["pollutant", "station_type"])
    by_type["index_pct"] = 100 * by_type["level"] / by_type["pollutant"].map(WHO)
    fig = px.bar(by_type, x="pollutant", y="index_pct", color="station_type", barmode="group",
                 labels={"index_pct": "% of WHO guideline", "pollutant": "", "station_type": "station"},
                 color_discrete_map={"background": "#4c9f70", "traffic": "#d1495b"})
    fig.add_hline(y=100, line_dash="dot")
    st.plotly_chart(fig, width="stretch")
    st.caption("Mean over all hours of the chosen months. Traffic stations do not measure ozone.")

    st.subheader("Measuring stations in Warsaw (2021-2023)")
    map_pollutant = st.selectbox("Pollutant on the map", [p for p in POLLUTANTS if p in stations["pollutant"].unique()])
    points = stations[stations["pollutant"] == map_pollutant].copy()
    points["pct_who"] = (100 * points["typical_level"] / WHO[map_pollutant]).round(0)
    points["color"] = points["pct_who"].map(index_color)
    layer = pdk.Layer("ScatterplotLayer", data=points, get_position="[longitude, latitude]", get_fill_color="color",
                      get_radius=450, radius_min_pixels=7, pickable=True, stroked=True, get_line_color=[40, 40, 40], line_width_min_pixels=1)
    st.pydeck_chart(pdk.Deck(layers=[layer], map_style=None,
                             initial_view_state=pdk.ViewState(latitude=52.23, longitude=21.01, zoom=10),
                             tooltip={"text": "{station_name}\n{station_type} station\ntypical level {typical_level} (" + "{pct_who}% of WHO)"}))
    st.caption("Colors indicate air quality relative to the WHO guideline: green is below 75%, yellow is around 100%, and red exceeds 125%. Typical level shows the station's median daily average from 2021–2023.")
    st.dataframe(
        points[["station_name", "station_type", "typical_level", "pct_who"]]
        .sort_values("pct_who")
        .rename(columns={
            "station_name": "Station name",
            "station_type": "Station type",
            "typical_level": "Typical level",
            "pct_who": "% of WHO",
        }),
        hide_index=True,
        width="stretch",
    )

# ---------- WEATHER ----------
with tab_weather:
    st.subheader("Which winter days are smoggy?")
    st.caption("Warsaw (2019–2023 heating seasons): Daily city-average PM2.5 vs. weather conditions")
    days = city_days[(city_days["pollutant"] == "PM2.5") & city_days["is_heating_season"] & city_days["avg_temp_c"].notna()].copy()
    days["above WHO"] = days["city_mean"] > days["who_24h"]
    fig = px.scatter(days, x="avg_temp_c", y="city_mean", color="avg_wind_kph", color_continuous_scale="Blues",
                     labels={"avg_temp_c": "mean temperature (°C)", "city_mean": "PM2.5 (µg/m³)", "avg_wind_kph": "wind (km/h)"},
                     opacity=0.7)
    fig.add_hline(y=WHO["PM2.5"], line_dash="dot", annotation_text="WHO 24-hour guideline")
    st.plotly_chart(fig, width="stretch")

    days["temperature"] = pd.cut(days["avg_temp_c"], [-30, 0, 5, 10, 40], labels=["below 0°C", "0-5°C", "5-10°C", "above 10°C"])
    days["wind"] = pd.cut(
        days["avg_wind_kph"],
        bins=[0, 10, 20, 200],
        labels=[
            "Calm wind (< 10 km/h)",
            "Light wind (10–20 km/h)",
            "Windy (> 20 km/h)",
        ],
    )
    table = days.pivot_table(index="temperature", columns="wind", values="above WHO", aggfunc="mean", observed=False).mul(100).round(0)
    table.index, table.columns = table.index.astype(str), table.columns.astype(str)
    st.write("**Share of days above the WHO PM2.5 guideline (%)**")
    st.dataframe(table, width="stretch")

# ---------- TREND ----------
with tab_trend:
    st.subheader("Smog days per heating season")
    seasons = city_days[city_days["heating_season"].notna() & city_days["heating_season"].between("2017/18", "2022/23")]
    smog = (seasons.assign(smog=(seasons["pollutant"] == "PM10") & (seasons["city_mean"] > seasons["eu_24h"]),
                           who=(seasons["pollutant"] == "PM2.5") & (seasons["city_mean"] > seasons["who_24h"]))
                   .groupby("heating_season", as_index=False)[["smog", "who"]].sum()
                   .rename(columns={"smog": "PM10 smog days (EU limit 50)", "who": "days above WHO PM2.5"}))
    fig = px.bar(smog.melt("heating_season", var_name="", value_name="days"), x="heating_season", y="days", color="",
                 barmode="group", labels={"heating_season": ""})
    st.plotly_chart(fig, width="stretch")

    st.subheader("Same stations or all stations?")
    st.caption("New stations open every year. To see true trends, compare stations active every year (at least 274 valid days/year) against all stations.")
    trend_pollutant = st.selectbox("Pollutant", POLLUTANTS, key="trend")
    sy = station_years[station_years["pollutant"] == trend_pollutant]
    full = sy[sy["valid_days"] >= 274].groupby("station")["year"].nunique()
    same = full[full == 7].index
    trend = pd.concat([
        sy.groupby("year", as_index=False)["typical_level"].mean().assign(stations="all stations"),
        sy[sy["station"].isin(same)].groupby("year", as_index=False)["typical_level"].mean()
          .assign(stations=f"same {len(same)} stations, every year"),
    ])
    fig = px.line(trend, x="year", y="typical_level", color="stations", markers=True,
                  labels={"typical_level": f"{trend_pollutant}, mean of station typical levels (µg/m³)", "year": ""})
    st.plotly_chart(fig, width="stretch")

# ---------- ABOUT ----------
with tab_about:
    st.markdown("""
**Data**: GIOŚ air quality measurements 2017-2023 via Kaggle (*Poland Air Quality Dataset (2017-2023) + weather*, Apache 2.0),
processed on Google Cloud: Cloud Storage → BigQuery bronze / silver / gold, Spark on Dataproc Serverless.

**Definitions** (semantic layer, `semantic/metrics.yaml`):
- *Valid day*: a 24-hour sample, or at least 18 of 24 hourly values.
- *City mean*: mean of the daily means of the city's stations.
- *Smog day*: city mean PM10 above the EU daily limit of 50 µg/m³.
- *Typical level*: median of station daily means.
- *Heating season*: October to March.
- *Hours*: `13:00-14:00` = the hourly mean that GIOŚ reports at 14:00. No daylight saving shifts.

**Limits**: patterns over past years, not a forecast. Ozone is measured only at background stations.
Weather is available from 2019. The station network grew over time (see *Is it getting better?*).

Code: Big Data Analytics project, University of Warsaw, 2026/27.
""")
