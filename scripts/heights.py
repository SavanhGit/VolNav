"""Estimate building heights in metres for the local vector map."""
import re

HEIGHT_TAGS = ("height", "building:levels")


# Typical above-ground storeys for untagged footprints, guided by local OSM
# medians. Use two storeys for generic buildings and uncommon types.
DEFAULT_LEVELS = {
    "roof": 1, "shed": 1, "garage": 1, "carport": 1, "pavilion": 1,
    "boathouse": 1, "greenhouse": 1,
    "apartments": 3, "school": 3, "office": 3, "stadium": 3, "arena": 3,
    "university": 4, "college": 4, "hospital": 4, "parking": 4, "dormitory": 4,
}


def building_height(tags):
    # OSM heights without units are metres. Ignore ambiguous measurements.
    height = re.fullmatch(r"(\d+(?:\.\d+)?)\s*(m|ft)?", str(tags.get("height", "")).strip())
    if height and float(height[1]) > 0:
        return float(height[1]) * (0.3048 if height[2] == "ft" else 1)

    levels = str(tags.get("building:levels", "")).strip()
    if not re.fullmatch(r"\d+(?:\.\d+)?", levels) or float(levels) <= 0:
        levels = DEFAULT_LEVELS.get(tags.get("building"), 2)
    return round(float(levels) * 3.2, 2)
