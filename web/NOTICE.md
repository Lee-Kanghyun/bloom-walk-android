# 데이터 및 외부 라이브러리

국내 OSM 후보 데이터와 여기서 생성하는 지역 집계 및 SQLite 데이터베이스는 © OpenStreetMap contributors, [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 배포합니다. [Geofabrik 대한민국 추출본](https://download.geofabrik.de/asia/south-korea.html)을 사용했습니다. 수정 가능한 데이터는 이 저장소의 `web/data/`에 있고, `scripts/prepare.mjs`로 앱의 데이터베이스를 재생성할 수 있습니다. APK에서도 ZIP 도구로 `assets/places.db`를 추출할 수 있습니다.

서울 배경 지도의 출처는 [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [OpenStreetMap](https://www.openstreetmap.org/copyright)입니다.

Leaflet의 저작권 고지 및 BSD 2-Clause 조건은 [원문](vendor/leaflet-LICENSE.txt)에 있습니다.

이 프로젝트는 비공식 팬 앱입니다. 경기장 현장 제보의 출처 링크와 날짜는 `stadium-reports.js`에, 모종 분류의 참고 문헌은 `catalog.js`에 있습니다. 게임 및 브랜드 명칭은 각 권리자에게 귀속됩니다.
