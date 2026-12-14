// Facility reports use a representative OSM position; others use player coordinates. IDs identify the
// nearby venue independently so another stadium cannot inherit a report.
const dc = 'https://gall.dcinside.com/mgallery/board/view/?id=pikmin&no=198694';
const blog = 'https://q11e.synology.me/blog/2024/07/18/피크민-데코-좌표/';

export const stadiumMatchMetres = 100;
export const stadiumReports = [
  {osmId:'way/76296795', lat:37.516415, lng:127.077570, date:'2025-06-04', url:dc},
  {osmId:'way/76296795', lat:37.515094, lng:127.07582, date:'2025-01-08', url:'https://theqoo.net/pikminbloom/3563508174'},
  {osmId:'way/472331098', lat:35.2225266, lng:128.5807325, date:'2025-06-04', url:dc},
  {osmId:'way/258637347', lat:37.498478, lng:126.865352, date:'2025-06-04', url:dc},
  {osmId:'way/175910262', lat:37.286414, lng:127.038099, date:'2024-07-18', url:blog},
  {osmId:'way/299921460', lat:37.318191, lng:126.818544, date:'2024-07-18', url:blog},
  {osmId:'way/822663886', lat:37.2503381820, lng:127.1639049053, note:'숲과 스타디움 아이콘 제보', url:'https://gall.dcinside.com/mgallery/board/view/?id=pikmin&no=329431'},
  {osmId:'way/822663886', lat:37.249715, lng:127.165189, note:'도서관과 스타디움 아이콘 제보', url:'https://gall.dcinside.com/mgallery/board/view/?id=pikmin&no=329431'},
  {osmId:'way/168102974', lat:37.568269, lng:126.897245, facility:true, note:'상암 경기장 주변에서 다른 아이콘과 함께 표시', url:'https://theqoo.net/pikminbloom/3571958089'},
  {osmId:'way/253468754', lat:37.530707, lng:126.880942, facility:true, note:'테니스장에서 목동야구장으로 가는 접근로에서 획득', url:'https://theqoo.net/pikminbloom/3712653617'},
  {osmId:'way/471233188', lat:37.022270, lng:127.863093, facility:true, name:'충주 조정경기장', note:'그랜드스탠드 끝 잔디 쪽, 제보 지도 1번에서 단독 표시', url:'https://theqoo.net/pikminbloom/3637580721'},
  {osmId:'way/1076758299', lat:36.95766255, lng:127.9178314, facility:true, leisure:'pitch', name:'충주종합운동장 동쪽 보조경기장', note:'동쪽 보조경기장에서 스타디움, 주경기장에서는 길거리 제보', url:'https://theqoo.net/pikminbloom/3632060936'},
];
