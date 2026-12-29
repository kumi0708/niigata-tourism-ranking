#!/usr/bin/env python3
"""Check bundled JSON invariants and published benchmark points independently."""
import json
import unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
DATA=json.loads((ROOT/"data/tourism.json").read_text(encoding="utf-8"))
TOTALS={2020:42006752,2021:42997139,2022:55324776,2023:62400540,2024:63363172}
SITES={2020:140,2021:149,2022:191,2023:209,2024:208}

class DataTests(unittest.TestCase):
    def test_dates_and_exact_prefecture_series(self):
        self.assertEqual(DATA["years"],list(TOTALS))
        self.assertEqual(len(set(DATA["municipalities"])),30)
        self.assertEqual([v["year"] for v in DATA["prefectureTrend"]],list(range(2019,2025)))
        self.assertEqual([v["total"] for v in DATA["prefectureTrend"]],[73303449,*TOTALS.values()])
        self.assertEqual(DATA["latestSummary"]["totalThousands"],62825)
        self.assertNotIn("2025",DATA["data"])

    def test_every_city_month_purpose_and_prior(self):
        for year in DATA["years"]:
            rec=DATA["data"][str(year)]
            cities=rec["municipalities"]
            pref=rec["prefecture"]
            self.assertEqual(set(cities),set(DATA["municipalities"]))
            self.assertEqual(sum(c["total"] for c in cities.values()),TOTALS[year])
            self.assertEqual(pref["total"],TOTALS[year])
            for city,c in [("県計",pref),*cities.items()]:
                with self.subTest(year=year,city=city):
                    self.assertEqual(len(c["months"]),12)
                    self.assertTrue(all(isinstance(v,int) and v>=0 for v in c["months"]))
                    self.assertEqual(sum(c["months"]),c["total"])
                    self.assertEqual(len(c["purposes"]),7)
                    values=[v["value"] for v in c["purposes"]]
                    self.assertEqual(sum(v for v in values if v is not None),c["total"])
                    if None in values:
                        self.assertEqual((year,city),(2020,"南魚沼市"))
                        self.assertIsNone(values[5])
                    if year>2020:
                        prior=DATA["data"][str(year-1)]
                        prev=prior["prefecture"] if city=="県計" else prior["municipalities"][city]
                        self.assertEqual(c["previous"],prev["total"])
                    self.assertEqual(sum(x["value"] for x in c["sites"]),c["siteSubtotal"])
                    self.assertLessEqual(c["siteSubtotal"],c["total"])
                    self.assertTrue(all(x["value"]>=50000 for x in c["sites"]))
                    self.assertEqual([x["value"] for x in c["sites"]],sorted([x["value"] for x in c["sites"]],reverse=True))
            for i in range(12):
                self.assertEqual(sum(c["months"][i] for c in cities.values()),pref["months"][i])
            for i in range(7):
                self.assertEqual(sum(c["purposes"][i]["value"] for c in cities.values() if c["purposes"][i]["value"] is not None),pref["purposes"][i]["value"])
            self.assertEqual(sum(len(c["sites"]) for c in cities.values()),SITES[year])
            self.assertEqual(DATA["sources"][str(year)]["format"],"PDF" if year<2022 else "Excel")

    def test_shibata_reference(self):
        cities=DATA["data"]["2024"]["municipalities"]
        city=cities["新発田市"]
        self.assertEqual(city["total"],1920361)
        self.assertEqual(city["previous"],1941437)
        self.assertEqual(round((city["total"]/city["previous"]-1)*100,1),-1.1)
        self.assertEqual(city["months"][7],340816)
        self.assertEqual(max(city["months"]),city["months"][7])
        self.assertEqual(city["sites"][0]["name"],"月岡温泉")
        self.assertEqual(city["sites"][0]["value"],386450)
        self.assertLess(city["siteSubtotal"],city["total"])

    def test_zero_without_surveyed_site_not_missing(self):
        city=DATA["data"]["2021"]["municipalities"]["粟島浦村"]
        self.assertEqual(city["total"],0)
        self.assertEqual(city["months"],[0]*12)
        self.assertIn("集計対象基準",city["note"])
        self.assertIn("15,842",city["note"])
        self.assertEqual(DATA["data"]["2022"]["municipalities"]["粟島浦村"]["previous"],0)

if __name__=="__main__":
    unittest.main()
