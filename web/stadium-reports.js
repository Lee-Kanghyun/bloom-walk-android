// Coordinates are the player's reported search positions. OSM IDs identify the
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
];
