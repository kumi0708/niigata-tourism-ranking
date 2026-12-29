# データ仕様・再現手順 / Data provenance & reproduction

## 出典と利用条件

このアプリは、新潟県「新潟県観光入込客統計」（令和2～6年）の公開表を改変（表形式をJSON化・集計・可視化）して利用しています。出典：[新潟県 観光統計情報](https://www.pref.niigata.lg.jp/sec/kankokikaku/1245960085415.html)、[新潟県オープンデータ利用規約](https://www.pref.niigata.lg.jp/site/userguide/od-kiyaku.html)、[クリエイティブ・コモンズ・ライセンス 表示4.0国際 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.ja)。

取得日：2026-12-29。各年1月1日～12月31日の暦年集計。2020・2021年分は県の表データExcelが確認できず、同じ確定統計の公式分割PDFから抽出した。2022～2024年分はExcelのキャッシュ済み数値を使用。元資料のファイル名やSHA-256はJSON内にも記録している。

| 年 | 公表ページ | 直接出典（第5～7表） | SHA-256 |
|---|---|---|---|
| 2020 | [令和2年](https://www.pref.niigata.lg.jp/sec/kankokikaku/irikomi2020.html) | [PDF 293902](https://www.pref.niigata.lg.jp/uploaded/attachment/293902.pdf) | `91784e58fd61e0f1a2864589399816cf337741d6deaa08c216079390ef49b88a` |
| 2021 | [令和3年](https://www.pref.niigata.lg.jp/sec/kankokikaku/r3irikomi.html) | [PDF 343294](https://www.pref.niigata.lg.jp/uploaded/attachment/343294.pdf) | `0cb9d9e336ac148e45dd2c76d2528aead2f18506a91e2b24755d4cf6f5bc5c94` |
| 2022 | [令和4年](https://www.pref.niigata.lg.jp/site/opendata/r4irikomi240122.html) | [Excel 407412](https://www.pref.niigata.lg.jp/uploaded/attachment/407412.xlsx) | `a021948380c95c4a332e70582e6e3d0a11fc98594c4b746de8f7e92edfc0f6f0` |
| 2023 | [令和5年](https://www.pref.niigata.lg.jp/site/opendata/r5irikomi.html) | [Excel 483583](https://www.pref.niigata.lg.jp/uploaded/attachment/483583.xlsx) | `08f8b354b8b7370cc28b8fe6f3ab52d3d28ea56eefb3ecfd54e8bc745f373c49` |
| 2024 | [令和6年](https://www.pref.niigata.lg.jp/site/opendata/r6irikomi.html) | [Excel 514847](https://www.pref.niigata.lg.jp/uploaded/attachment/514847.xlsx) | `7a30cd5926d988243aef7af2eda5816e2ba4d86ac450621542c0736dd4e072cc` |

2019年の県計は2020年の第5表前年欄（73,303,449人）に基づく。2025年は[令和7年調査結果（2026-10-09公表）](https://www.pref.niigata.lg.jp/site/opendata/r7kankouirikomikyakutoukei.html)の[要約 PDF](https://www.pref.niigata.lg.jp/uploaded/attachment/512481.pdf)で県計62,825千人（端数処理あり）は確認できたが、詳細市町村別第5～7表・Excelは未確認。ランキングと正確な人数で比較する年推移の範囲からは除外し、要約を独立情報として掲載する。

## 変換手順

Python 3.10以上。リポジトリのルートで実行する。

```sh
python -m venv .venv
source .venv/bin/activate             # Windows: .venv\Scripts\Activate.ps1
python -m pip install -r tools/requirements.txt
python tools/convert.py --download
python tools/test_data.py
```

`--download` は不足する公式元ファイルを `data/source/` に保存する（既存ファイルがあれば再利用）。2026-12-29時点のファイルSHA-256と異なると変換を中止し、原典の改訂を人間が確認できるようにする。県がファイルを差し替えた場合、検証結果を確認のうえ、スナップショット日時とハッシュを更新する。ダウンロード済みの元ファイルが揃っていれば `--download` は不要。変換結果は `data/tourism.json`。

```mermaid
flowchart LR
  P["2020–21 公式PDF"] --> X["罫線を解析して表セル抽出"]
  E["2022–24 公式Excel"] --> Y["openpyxl / キャッシュ値"]
  X --> N["自治体名を正規化・結合セルを処理"]
  Y --> N
  N --> V["第5・6表の総数と内訳を照合"]
  V --> S["第7表の公表可能な主要地点だけを結合"]
  S --> J["data/tourism.json"]
  J --> W["静的Web: ランキング・各市町村"]
```

- PDF版は第5表が左右2ページ（1～6月、7～12月＋年間＋前年）で分割される。pdfplumberで罫線と結合セルを復元し、自治体名を照合して12か月を結合。画像OCRや手入力による数値補完ではない。
- Excel版は第5表と第6表が1市町村につき1行。月、当年計、前年計、増減率は列で分離されている。第7表は自治体名の結合セルを前方補完し、2023年以降の列ずれをヘッダーから検出。
- NFKCと空白除去を自治体名のみに適用し、注記・佐渡地域の表記を対応付ける。小計を除き、県内30市町村＋県計とする。観光地点名は改行・先頭末尾空白のみ整理し、原表の表記と分類を尊重する。
- 前年値は原表の列を読み、前年比をアプリ側で計算する。前年0人では増減率を計算しない。第7表の前年欄が「中止」などの文字列なら不明（null）とする。
- 第6表の分類は原表7分類（自然、歴史・文化、温泉・健康、スポーツ・レクリエーション、都市型観光、その他、行祭事・イベント）。

## 検証結果（2026-12-29）

各年の第5表月別12か月合計、第6表分類別合計、自治体合計と県計、県計月別・分類別の各列を突合。2021～24年は前年セルが前回の年計と一致。2022～24年の第1表年計も第5表と一致。150市町村年レコード、1,800月別セル、1,050分類別セル（うち1件は原表空欄）を検証。第7表の主要観光地点は897年地点レコード（延べ市町村×年地点件数、同一地点が複数年掲載される）。

| 年 | 県総数 | 新発田市総数 | 新発田順位 | 第7表の掲載地点件数 |
|---|---:|---:|---:|---:|
| 2020 | 42,006,752 | 1,240,455 | 12 | 140 |
| 2021 | 42,997,139 | 1,207,632 | 11 | 149 |
| 2022 | 55,324,776 | 1,748,651 | 11 | 191 |
| 2023 | 62,400,540 | 1,941,437 | 9 | 209 |
| 2024 | 63,363,172 | 1,920,361 | 10 | 208 |

2024年新発田市：前年比−1.1%、8月340,816人が最大、主要地（第7表）最多は月岡温泉386,450人。第7表の新発田市掲載地点合計は1,270,697人。第7表は年間5万人以上かつ公表可能な地点に限定されるため、第5・6表の市町村全体合計とは一致しない。全対象自治体の掲載地点合計が年計以下であることを検証した。

## 注意事項

- 延べ入込数であり、ユニーク観光客数ではない。同一人物の複数地点入込は重複しうる。
- 年によって対象地点数が変わるため、厳密な同条件の経年比較ではない。
- 2021年粟島浦村は集計基準を満たす地点がなかったため、公表値が0人。これは観光客が皆無だったことを意味しない。資料記載の別条件の参考値15,842人を県計に足していない。
- 2020年南魚沼市第6表「その他」が空欄。JSONではnullとして記録し、既知の6分類合計は公表年計と一致する。0と推測して埋めていない。
- 主要観光地点の非掲載は、観光施設が存在しないことを意味しない。第7表の地点分類を第6表の再集計に使わない（原表の分類表記自体に年差があり、掲載地点一覧がそもそも限定的）。
- 県の公表後修正・統計調査手法変更の可能性があるため、必要に応じて公表元を確認してください。自治体がアプリの動作・内容を保証するものではない。

## English

The data uses the official Niigata Prefecture Tourism Visitor Statistics, calendar-year 2020–2024, under the prefectural open data terms (CC BY 4.0, adapted to JSON and charts). For 2020–21, official detailed PDFs provide the full municipal tables; spreadsheets were not found. For 2022–24, original Excel worksheets were used. The 2025 press summary gives 62,825 thousand visits, rounded, but detailed municipal tables were not found; it is excluded from municipal rankings and the exact 2019–2024 prefectural trend.

Table 5 and Table 6 totals, monthly/category breakdowns, municipal and prefectural totals and previous-year crosschecks passed. Table 7 is a published subset of major sites, annual visits of at least 50,000, so its totals need not match Tables 5 and 6. The published 2021 Awashimaura zero denotes no survey-eligible sites, not an absence of tourists. One blank 2020 Minamiuonuma category cell remains null. Visit counts are cumulative, not unique people; the surveyed locations can change between years.
