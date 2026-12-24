# AfroKauf Market Map

An interactive map of Germany's 401 districts (NUTS 3). It shows:
- where African citizens live (Census 2022, scaled to today's Eurostat total);
- how many small African shops and supermarkets each district's market can carry;
- shop pins from a pasted list (town or postcode), and the "white spots" with room for more shops.

Files: `index.html` (the page), `districts.json` (district shapes and census counts, projected), `places.csv` (towns and postcodes with map position and district).

Model (same as the Market Data Sheet): citizens today per place = census count / census total × Germany today; market = citizens × spending per person; shops it can carry = market × share in African shops / sales a shop needs.

Data: Eurostat cens_21ctzha_r3 (Census 2022); Eurostat Nuts2json (NUTS 2021, © EuroGeographics); GeoNames via all-the-cities (towns); german-zip-codes + WZB plz_geocoord (postcodes).
The scripts in `build/` rebuild the data files from those downloads.

## Offline version
`python3 build/offline.py` writes `AfroKauf-Market-Map-offline.html`: one file with the data and fonts inside.
Open it in any browser without internet. Saved numbers and shop lists stay in that browser (localStorage) and do not sync with the online map.
