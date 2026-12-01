"""
Deterministic xlrd parser for data.gov.in GODL Census 2011 Primary Census Abstract (PCA)
BIFF8 (.xls) workbooks:
  - PCA0000_2011_MDDS.xls (National + State totals)
  - PCA0100_2011_MDDS.xls .. PCA3500_2011_MDDS.xls (State + District totals)
  - PCA_CDB_1401_F_Census.xls (Senapati, Manipur CD Block totals for reconciliation)
"""

import json
import os
import re
import sys
import xlrd


def format_code(val, width):
    """Normalize numeric or string Census/MDDS administrative codes to zero-padded strings."""
    if isinstance(val, (int, float)):
        return str(int(round(val))).zfill(width)
    s = str(val).strip()
    if re.fullmatch(r"\d+\.0+", s):
        s = s.split(".", 1)[0]
    return s.zfill(width)


def parse_int_vector(vals, context_label):
    """Convert 85 raw PCA metric cells into exact Python ints; raise on missing cells."""
    if len(vals) != 85:
        raise ValueError(f"{context_label}: expected 85 metric columns, got {len(vals)}")
    out = []
    for idx, cell in enumerate(vals):
        if cell is None or (isinstance(cell, str) and cell.strip() == ""):
            raise ValueError(f"{context_label}: missing cell at metric index {idx}")
        out.append(int(round(float(cell))))
    return out


def parse_mdds_file(xls_path):
    """Parse one MDDS PCA 2011 .xls file (98 columns: 13 geo/admin + 85 metrics)."""
    wb = xlrd.open_workbook(xls_path)
    sh = wb.sheet_by_index(0)
    if sh.ncols != 98:
        raise ValueError(f"{xls_path}: expected 98 columns, got {sh.ncols}")

    headers = [re.sub(r"\s+", " ", str(h)).strip() for h in sh.row_values(0)]
    rows = []
    for r_idx in range(1, sh.nrows):
        v = sh.row_values(r_idx)
        level = str(v[10]).strip()
        name = re.sub(r"\s+", " ", str(v[11])).strip()
        tru = str(v[12]).strip()
        rows.append(
            {
                "mdds_state_code": format_code(v[0], 2),
                "mdds_district_code": format_code(v[1], 2),
                "state_code": format_code(v[4], 2),
                "district_code": format_code(v[5], 3),
                "level": level,
                "name": name,
                "tru": tru,
                "values": parse_int_vector(v[13:98], f"{os.path.basename(xls_path)} row {r_idx}"),
            }
        )
    return {
        "file": os.path.basename(xls_path),
        "row_count": len(rows),
        "metric_headers": headers[13:98],
        "rows": rows,
    }


def parse_cdb_file(xls_path):
    """Parse Manipur Senapati CD Block PCA .xls file (96 columns: 11 geo/admin + 85 metrics)."""
    wb = xlrd.open_workbook(xls_path)
    sh = wb.sheet_by_index(0)
    if sh.ncols != 96:
        raise ValueError(f"{xls_path}: expected 96 columns, got {sh.ncols}")

    cd_block_sums = {"Total": [0] * 85, "Rural": [0] * 85, "Urban": [0] * 85}
    cd_blocks = []
    for r_idx in range(1, sh.nrows):
        v = sh.row_values(r_idx)
        level = str(v[8]).strip()
        if level != "CD BLOCK":
            continue
        tru = str(v[10]).strip()
        if tru not in cd_block_sums:
            raise ValueError(f"{xls_path} row {r_idx}: unexpected TRU {tru!r}")
        vec = parse_int_vector(v[11:96], f"{os.path.basename(xls_path)} row {r_idx}")
        for i in range(85):
            cd_block_sums[tru][i] += vec[i]
        if tru == "Total":
            cd_blocks.append(
                {
                    "cd_block_code": format_code(v[2], 4),
                    "name": re.sub(r"\s+", " ", str(v[9])).strip(),
                    "population_persons": vec[1],
                }
            )
    return {
        "file": os.path.basename(xls_path),
        "row_count": sh.nrows - 1,
        "cd_blocks": cd_blocks,
        "cd_block_sums": cd_block_sums,
    }


def parse_raw_directory(raw_dir):
    """Parse all 36 MDDS files + Senapati CDB file in raw_dir into a structured dict."""
    india_file = os.path.join(raw_dir, "PCA0000_2011_MDDS.xls")
    cdb_file = os.path.join(raw_dir, "PCA_CDB_1401_F_Census.xls")
    india_parsed = parse_mdds_file(india_file)
    cdb_parsed = parse_cdb_file(cdb_file)

    state_files = {}
    for code_num in range(1, 36):
        st_code = str(code_num).zfill(2)
        fname = f"PCA{st_code}00_2011_MDDS.xls"
        fpath = os.path.join(raw_dir, fname)
        state_files[st_code] = parse_mdds_file(fpath)

    return {
        "india_file": india_parsed,
        "state_files": state_files,
        "senapati_cdb": cdb_parsed,
    }


def main():
    if len(sys.argv) != 3:
        print("Usage: parse_census_xls.py <raw_dir> <out_json>", file=sys.stderr)
        sys.exit(2)
    raw_dir = sys.argv[1]
    out_json = sys.argv[2]
    payload = parse_raw_directory(raw_dir)
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(payload, f)


if __name__ == "__main__":
    main()
