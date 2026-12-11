"""The semantic layer as a small module: load metrics.yaml and build SQL from measure and dimension names.
Same metric_query as in notebooks/04_semantic_layer.ipynb, so that other notebooks can import it."""
import re
from pathlib import Path

import yaml

_metrics = yaml.safe_load(open(Path(__file__).with_name("metrics.yaml"), encoding="utf-8"))
SOURCES = _metrics["sources"]
DIMENSIONS = {d["name"]: d for d in _metrics["dimensions"]}
MEASURES = {m["name"]: m for m in _metrics["measures"]}
FILTERS = {f["name"]: f for f in _metrics["named_filters"]}


def alias(name):
    """'WHO exceedance share (%)' -> 'who_exceedance_share'"""
    return re.sub(r"\W+", "_", name).strip("_").lower()


def metric_query(measures, dimensions=(), where=(), order_by=None, limit=None):
    ms = [MEASURES[m] for m in measures]
    sources = {m["source"] for m in ms}
    assert len(sources) == 1, f"measures come from different sources: {sources}"
    table = SOURCES[sources.pop()]["table"]

    select = [f"{DIMENSIONS[d]['expr']} AS {alias(d)}" for d in dimensions] + [f"{m['expr']} AS {alias(m['name'])}" for m in ms]
    conditions = [FILTERS[w]["expr"] if w in FILTERS else w for w in where]

    sql = f"SELECT {', '.join(select)}\nFROM {table}"
    if conditions:
        sql += "\nWHERE " + "\n  AND ".join(conditions)
    if dimensions:
        sql += "\nGROUP BY " + ", ".join(str(i + 1) for i in range(len(dimensions)))
    if order_by:
        sql += f"\nORDER BY {order_by}"
    if limit:
        sql += f"\nLIMIT {limit}"
    return sql
