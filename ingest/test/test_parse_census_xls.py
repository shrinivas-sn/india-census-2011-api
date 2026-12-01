import os
import sys
import unittest

INGEST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if INGEST_DIR not in sys.path:
    sys.path.insert(0, INGEST_DIR)

from parse_census_xls import format_code, parse_cdb_file, parse_mdds_file


class TestParseCensusXls(unittest.TestCase):
    def test_format_code_handles_floats_and_strings(self):
        self.assertEqual(format_code(10.0, 2), "10")
        self.assertEqual(format_code("01", 2), "01")
        self.assertEqual(format_code(272.0, 3), "272")
        self.assertEqual(format_code("005", 3), "005")

    def test_cached_raw_files_if_present(self):
        raw_dir = os.path.join(INGEST_DIR, "raw")
        p_india = os.path.join(raw_dir, "PCA0000_2011_MDDS.xls")
        p_cdb = os.path.join(raw_dir, "PCA_CDB_1401_F_Census.xls")
        if not (os.path.exists(p_india) and os.path.exists(p_cdb)):
            self.skipTest("ingest/raw files not cached")

        india_parsed = parse_mdds_file(p_india)
        self.assertEqual(india_parsed["row_count"], 108)
        self.assertEqual(len(india_parsed["rows"]), 108)
        india_total = next(
            r for r in india_parsed["rows"] if r["level"] == "India" and r["tru"] == "Total"
        )
        self.assertEqual(india_total["values"][1], 1210569573)

        cdb_parsed = parse_cdb_file(p_cdb)
        self.assertEqual(cdb_parsed["row_count"], 705)
        self.assertEqual(cdb_parsed["cd_block_sums"]["Total"][1], 479148)
        self.assertEqual(cdb_parsed["cd_block_sums"]["Rural"][1], 471672)
        self.assertEqual(cdb_parsed["cd_block_sums"]["Urban"][1], 7476)


if __name__ == "__main__":
    unittest.main()
