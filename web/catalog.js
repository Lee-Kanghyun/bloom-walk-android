import {stadiumMatchMetres} from './stadium-reports.js';
// These rules describe candidate OSM features. They do not reproduce the game's private place database.
const wiki = ['피크민 위키 · 장소별 태그', 'https://www.pikminwiki.com/Decor_Pikmin#Decor_types'];
const osm = ['OSM 위키 · 추정 태그', 'https://wiki.openstreetmap.org/wiki/Pikmin_Bloom#Possible_tags_used'];
const official = slug => ['피크민 블룸 공식 안내', 'https://pikminbloom.com/ko/news/' + slug];
const report = (label, post) => ['레딧 · ' + label, 'https://www.reddit.com/r/PikminBloomApp/comments/' + post + '/'];
const field = report('지도와 현장 모종 서치 비교', '1y2iqog');
const detector = ['공식 도움말 · 모종 서치가 찾는 모종', 'https://scopelyexplore.helpshift.com/hc/ko/11-pikmin-bloom/faq/2182-items-and-the-effects/'];
const communityMap = ['커뮤니티 지도 · 태그와 변경 이력', 'https://www.pikmin-map.pixelpirate.fr/about'];
const tags = (key, ...values) => ({[key]: values});

function entry(name, label, decor, group, emoji, rules, note, ...sources) {
  return {name, label, decor, group, emoji, rules, note, links: [wiki, ...sources]};
}

const outdoors = '자연·야외';
const dining = '음식·카페';
const shops = '쇼핑·생활';
const leisure = '문화·시설';
const travel = '교통·숙박';

export const kinds = {
  mountain: entry('산', '산봉우리', '산 핀배지', outdoors, '⛰️',
    [tags('natural','peak')], '산 정상으로 기록된 지점을 찾습니다. 배지에는 모종을 발견한 산의 이름이 들어갑니다.', official('august24-mountaindecor')),
  theme: entry('테마파크', '테마파크', '테마파크 티켓', leisure, '🎡',
    [tags('tourism','theme_park','aquarium')], '놀이공원과 OSM에 수족관으로 등록된 곳을 후보로 표시합니다. 수족관에서는 플레이어의 테마파크 모종 획득 사례가 있습니다. 같은 장소 종류에 관람차와 해적선 티켓이 있습니다.', official('0805'), report('수족관에서 테마파크 모종 획득','1t3v3j5')),
  stadium: entry('경기장', '경기장', '스타디움 열쇠고리', leisure, '🏟️',
    [tags('leisure','stadium')], '국내 플레이어가 스타디움 아이콘을 제보한 좌표와 OSM 경기장을 대조합니다. 시설명 제보는 해당 시설의 대표 위치에 표시합니다. 좌표 제보는 경기장 경계 또는 지점에서 '+stadiumMatchMetres+' m 이내인 제보만 수록합니다. 근접 알림은 표시된 핀을 기준으로 합니다.', official('may25-stadiumdecor'), detector, report('경기장별 서치 결과 차이','103jpy8'), ['디시인사이드 · 플레이어의 스타디움 스폿 기록','https://gall.dcinside.com/mgallery/board/view/?id=pikmin&no=198694'], ['더쿠 · 목동야구장 인근 획득 후기','https://theqoo.net/pikminbloom/3712653617']),
  restaurant: entry('레스토랑', '레스토랑', '셰프 모자', dining, '🍽️',
    [tags('amenity','restaurant')], '음식점으로 등록된 장소를 찾습니다. 요리 종류가 함께 기록된 음식점은 전문점 후보와 겹칠 수 있습니다. 현장에서는 모종 서치의 아이콘을 확인하세요.', field),
  cafe: entry('카페', '카페', '커피잔', dining, '☕',
    [tags('amenity','cafe')], '카페로 등록된 지점을 찾습니다. 빵이나 디저트를 함께 파는 곳의 게임 분류는 매장마다 달라질 수 있습니다.', field),
  sweetshop: entry('디저트 가게', '디저트 가게', '마카롱 · 도넛', dining, '🍩',
    [tags('shop','pastry')], '위키의 페이스트리 전문점 태그를 사용합니다. 사탕·아이스크림을 파는 가게에서도 탐지 결과가 엇갈립니다.', official('june23-donutdecorpikmin'), report('디저트 가게 태그 현장 비교','10jmim3')),
  cinema: entry('영화관', '영화관', '팝콘 스낵', leisure, '🎬',
    [tags('amenity','cinema')], '영화관으로 등록된 지점을 찾습니다. 복합 쇼핑몰에서는 영화관이 별도 시설로 기록된 위치를 확인하세요.'),
  pharmacy: entry('약국', '약국', '칫솔', shops, '💊',
    [tags('amenity','pharmacy')], '약국 주변이 후보입니다. 일부 약국에서는 화장품 가게 데코도 보고되지만, 지도에서 두 종류를 일괄 부여하지 않습니다.', official('sept23-makeupdecor')),
  zoo: entry('동물원', '동물원', '민들레', leisure, '🦁',
    [tags('tourism','zoo')], '동물원 구역으로 기록된 장소를 찾습니다. 방문 가능한 입구 근처에서도 게임의 모종 서치를 확인해 보세요.'),
  forest: entry('숲', '숲', '사슴벌레 · 도토리', outdoors, '🌳',
    [tags('natural','wood'),tags('landuse','forest')], '나무가 우거진 지역이나 산림으로 기록된 구역을 사용합니다. 같은 숲에서 두 데코의 모종을 찾을 수 있습니다.', field),
  waterside: entry('물가', '물가', '루어', outdoors, '💧',
    [tags('natural','water')], '피크민 위키와 커뮤니티 지도에서 공통으로 사용하는 수역 태그를 따릅니다. 호수·연못 또는 강의 수면이 기록된 곳이 후보입니다.', communityMap),
  post: entry('우체국', '우체국', '우표', shops, '✉️',
    [tags('amenity','post_office')], '우편 업무를 하는 우체국 지점을 찾습니다. 지도는 우편함 하나마다 우체국 후보를 만들지 않습니다.'),
  gallery: entry('미술관', '미술관·화랑', '액자', leisure, '🖼️',
    [tags('shop','art')], '여러 미술관을 방문해도 아이콘이 뜨지 않았다는 제보가 있어, 지도에는 피크민 위키가 제시하는 미술품 판매점 태그가 있는 곳만 표시합니다.', report('미술관·미술품점 현장 사례','1dwopni')),
  airport: entry('공항', '공항', '장난감 비행기 · 수하물 태그', travel, '✈️',
    [tags('aeroway','aerodrome')], '공항으로 등록된 곳을 표시합니다. 모종 서치에서 공항 카테고리를 확인할 수 있으며, 장난감 비행기와 수하물 태그 중 어느 데코가 나올지는 이 핀으로 구분할 수 없습니다.', official('aug26-luggagetagdecor')),
  station: entry('기차역', '기차역', '종이 기차 · 티켓', travel, '🚉',
    [tags('railway','station'),tags('building','train_station')], '철도역이나 역사 건물로 기록된 곳에 기차역 후보를 표시합니다.', official('0531')),
  beach: entry('해변', '해변', '조개껍데기', outdoors, '🐚',
    [tags('natural','beach')], '해변으로 기록된 구역을 찾습니다. 바다를 따라 걷더라도 해안선과 해변 구역은 서로 다를 수 있습니다.', field),
  burger: entry('햄버거 가게', '패스트푸드점', '햄버거', dining, '🍔',
    [tags('amenity','fast_food')], '피크민 위키의 패스트푸드점 태그를 따릅니다. 햄버거 이외의 음식을 파는 매장도 이 태그를 쓰므로 현장에서 모종 서치의 아이콘을 확인하세요.'),
  convenience: entry('편의점', '편의점', '병뚜껑 · 간식', shops, '🏪',
    [tags('shop','convenience')], '편의점으로 기록된 매장을 찾습니다. 병뚜껑과 간식 데코가 이 장소 종류에 속합니다.', official('0426')),
  supermarket: entry('슈퍼마켓', '슈퍼마켓', '버섯 · 바나나', shops, '🛒',
    [tags('shop','supermarket')], '슈퍼마켓으로 기록된 매장을 찾습니다. 매장 바로 옆에서도 슈퍼마켓 아이콘이 뜨지 않았다는 현장 제보가 있습니다.', report('슈퍼마켓 앞에서의 탐지 결과','1lbrosp')),
  bakery: entry('베이커리', '빵집', '바게트 · 페이스트리', dining, '🥖',
    [tags('shop','bakery')], '빵집 주변에서는 바게트와 페이스트리 데코를 찾을 수 있습니다. 디저트 가게의 마카롱·도넛은 별도 분류입니다.', official('sep26-pastrydecor')),
  salon: entry('미용실', '미용실', '가위', shops, '✂️',
    [tags('shop','hairdresser')], '헤어 미용실이나 이발소로 기록된 지점을 찾습니다.'),
  clothes: entry('의류 매장', '의류·신발 매장', '머리끈', shops, '👕',
    [tags('shop','clothes','shoes')], '의류 매장과 신발 매장이 위키의 장소 후보에 포함됩니다.'),
  park: entry('공원', '공원', '클로버 · 네잎클로버', outdoors, '🍀',
    [tags('leisure','park')], '공원 구역 안과 가장자리가 후보입니다. 네잎클로버도 같은 공원 모종에서 나와 장소만으로는 구별할 수 없습니다.', field),
  books: entry('도서관·서점', '도서관·서점', '작은 책', leisure, '📚',
    [tags('amenity','library'),tags('shop','books')], '도서관과 책을 판매하는 서점에서 같은 작은 책 데코 모종을 찾습니다.'),
  sushi: entry('초밥집', '초밥집', '초밥', dining, '🍣',
    [tags('cuisine','sushi')], '초밥을 취급한다고 기록된 장소가 후보입니다. 일본 음식점으로만 등록된 곳은 실제 게임에서 직접 확인해야 합니다.'),
  bus: entry('버스 정류장', '버스 정류장', '종이 버스', travel, '🚏',
    [tags('highway','bus_stop')], '버스 정류장 표지가 기록된 지점을 찾습니다.'),
  italian: entry('이탈리아 음식점', '이탈리아 음식점', '피자 · 파스타', dining, '🍕',
    [tags('cuisine','italian','pizza','pasta')], '이탈리아 요리·피자·파스타로 기록된 곳을 표시합니다. 지중해 요리는 자료 간에 판정이 엇갈려 이 지도의 기준에서 제외했습니다.', osm, communityMap, official('april25-pastadecor')),
  ramen: entry('라멘 가게', '라멘·면 요리점', '라멘 열쇠고리', dining, '🍜',
    [tags('cuisine','ramen','noodle','udon','soba','chinese')], '라멘·면 요리점이 후보입니다. 중국 음식점에서 라멘 아이콘이 표시됐다는 현장 사례가 있어 위키의 중국 요리 태그도 사용합니다.', official('feb24-ramendecor'), report('중국 음식점의 라멘 아이콘','12nkos7')),
  bridge: entry('다리', '다리', '다리 핀배지', travel, '🌉',
    [tags('bridge','yes')], '도로·보행로·철도가 다리 위를 지나는 구간을 찾습니다. 고가도로에서도 발견 사례가 있습니다.', official('april24-bridgedecor'), report('고가도로의 다리 데코','1v1c873')),
  hotel: entry('호텔', '호텔', '호텔 어메니티', travel, '🏨',
    [tags('tourism','hotel')], '호텔로 등록된 숙박 시설 주변이 후보입니다.'),
  makeup: entry('화장품 가게', '화장품 가게·백화점', '메이크업', shops, '💄',
    [tags('shop','cosmetics','department_store')], '공식 안내에는 화장품 가게와 일부 백화점·약국이 포함됩니다. 어느 백화점이나 약국이 해당하는지는 공개되지 않았습니다.', official('sept23-makeupdecor')),
  appliance: entry('가전제품 상점', '가전제품 상점', '배터리 · 요정불', shops, '🔋',
    [tags('shop','appliance','computer','electronics')], '가전·컴퓨터·전자제품 매장이 후보입니다. 노랑피크민에 해당하며 두 데코가 같은 장소 종류를 공유합니다.', official('dec23-fairylightsdecor')),
  curry: entry('카레 음식점', '카레 음식점', '카레 그릇', dining, '🍛',
    [tags('cuisine','curry','indian','sri_lankan')], '카레 전문점과 인도·스리랑카 요리로 등록된 곳을 찾습니다. 같은 종류의 음식점이어도 실제 탐지 결과가 다를 수 있습니다.', official('march24-currydecor'), report('인도 음식점의 탐지 차이','1cct11e')),
  hardware: entry('철물점', '철물점·DIY 매장', '도구', shops, '🛠️',
    [tags('shop','hardware','doityourself')], '철물점과 DIY 용품점으로 등록된 매장이 후보입니다.'),
  university: entry('대학교', '대학교·대학', '대학 문장 패치', leisure, '🎓',
    [tags('amenity','university','college')], '대학교와 대학으로 등록된 캠퍼스에서 빨강·노랑·파랑 모종을 찾습니다.'),
  mexican: entry('멕시코 음식점', '멕시코 음식점', '타코', dining, '🌮',
    [tags('cuisine','mexican')], '멕시코 요리를 취급하는 것으로 기록된 장소를 찾습니다.', field),
  laundry: entry('세탁소', '세탁소·빨래방', '세탁 용품', shops, '🧺',
    [tags('shop','laundry','dry_cleaning')], '셀프 빨래방과 드라이클리닝 세탁소가 같은 장소 종류에 포함됩니다.', official('mar25-laundryaiddecor')),
  korean: entry('한국 음식점', '한국 음식점', '김치', dining, '🥬',
    [tags('cuisine','korean')], '한식을 취급하는 장소가 후보이며 해외의 한식당도 포함됩니다. 2026년 3월부터 김치 데코 여덟 종류가 제공됩니다.', official('mar26-kimchidecor'), report('한국 음식점과 탐지 결과','1ril56z')),
  stationery: entry('문구점', '문구점·공예 용품점', '문구', shops, '✏️',
    [tags('shop','stationery','craft')], '공식 출현 장소는 문구점입니다. 위키에 실린 공예 용품점 태그도 추정 후보로 표시합니다.', official('june26-stationerydecor'), report('문구 모종 발견 사례','1u3g0a4')),
};
