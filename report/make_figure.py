"""Figure for the paper: air quality index by hour, winter vs summer, parks vs busy roads (Warsaw, 2019-2023).
Uses the same extracts and the same index as the dashboard (dashboard/data, dashboard/app.py)."""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

DATA = Path(__file__).parents[1] / "dashboard" / "data"
hourly = pd.read_parquet(DATA / "hourly.parquet")
pollutants = pd.read_parquet(DATA / "pollutants.parquet").set_index("pollutant")
WHO = pollutants["who_24h"].fillna(pollutants["who_8h"]).to_dict()
SEASONS = {"winter": [10, 11, 12, 1, 2, 3], "summer": [4, 5, 6, 7, 8, 9]}

h = hourly[hourly["year"].between(2019, 2023)]


def index_by_hour(station_type, months):
    rows = h[h["month_of_year"].isin(months) & (h["station_type"] == station_type)]
    if station_type != "background":   # ozone only at background stations, as in the dashboard
        rows = pd.concat([rows, h[h["month_of_year"].isin(months) & (h["station_type"] == "background") & (h["pollutant"] == "O3")]])
    rows = rows.assign(total=rows["mean_hourly_level"] * rows["hourly_values"])
    g = rows.groupby(["pollutant", "hour_of_day"])[["total", "hourly_values"]].sum().reset_index()
    g["index_pct"] = 100 * g["total"] / g["hourly_values"] / g["pollutant"].map(WHO)
    return g.groupby("hour_of_day")["index_pct"].max()


fig, ax = plt.subplots(figsize=(6.7, 2.45), dpi=300)
styles = {("winter", "background"): ("#1f5fa8", "-"), ("winter", "traffic"): ("#1f5fa8", "--"),
          ("summer", "background"): ("#e08a1e", "-"), ("summer", "traffic"): ("#e08a1e", "--")}
names = {"background": "parks and estates", "traffic": "busy roads"}
for (season, st), (colour, dash) in styles.items():
    s = index_by_hour(st, SEASONS[season])
    ax.plot(s.index, s.values, color=colour, linestyle=dash, linewidth=1.6, label=f"{season}, {names[st]}")
ax.axhline(100, color="grey", linewidth=0.8, linestyle=":", label="WHO guideline (100%)")
ax.axvspan(12.5, 14.5, color="#1f5fa8", alpha=0.08)   # hours 13 and 14 = 13:00-15:00
ax.text(13.5, ax.get_ylim()[1] * 0.97, "best 2 hours in winter", ha="center", va="top", fontsize=6.5, color="#1f5fa8")
ax.set_xticks(range(0, 24, 2))
ax.set_xticklabels([f"{x:02d}" for x in range(0, 24, 2)], fontsize=7)
ax.tick_params(axis="y", labelsize=7)
ax.set_xlabel("hour of the day (start of the hourly mean)", fontsize=7)
ax.set_ylabel("% of WHO guideline", fontsize=7)
ax.set_xlim(-0.3, 23.3)
ax.set_ylim(bottom=0)
for side in ("top", "right"):
    ax.spines[side].set_visible(False)
ax.legend(fontsize=6.5, ncol=3, frameon=False, loc="upper center", bbox_to_anchor=(0.5, -0.32))
fig.tight_layout()
out = Path(__file__).with_name("figure_hours.png")
fig.savefig(out, bbox_inches="tight")
print("saved", out)
