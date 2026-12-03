const official = (slug) => ['피크민 블룸 공식 공지', 'https://pikminbloom.com/ko/news/' + slug];
const seedlingFaq = ['공식 도움말 · 모종과 날씨', 'https://niantic.helpshift.com/hc/ko/23-pikmin-bloom/faq/3343-faq-about-seedlings/'];
const weather = ['게임 날씨 판정 안내', 'https://community.pikminbloom.com/t/about-the-weather-information-used-in-pikmin-bloom/192'];
function entry(name,group,condition,links) {
  return {name,group,condition,links};
}
export const conditions = [
  entry('비 오는 날 · 잎사귀 모자','날씨',
    '게임 내 날씨가 비일 때 파랑피크민이 잎사귀 모자를 얻을 수 있어요. 레딧에서는 평소 길거리만 잡히는 곳에서 비 아이콘을 확인한 사례가 있어요. 현장에서 모종 서치의 주변 장소를 확인하세요.',
    [official('0613'),seedlingFaq,weather,['레딧 · 게임 날씨와 실제 날씨 차이','https://www.reddit.com/r/PikminBloomApp/comments/1vzysyz/no_rain_pikmin_in_a_thunderstorm/']]),
  entry('눈 오는 날 · 눈','날씨',
    '게임 내 날씨가 눈일 때 파랑·하양·얼음피크민의 눈 데코를 만날 수 있어요. 레딧에서는 평소 길거리만 표시되는 곳에서 눈 아이콘을 확인하라고 안내해요.',
    [official('dec23-snowdecor'),seedlingFaq,official('nov25-dlc'),['레딧 · 눈 모종 관찰','https://www.reddit.com/r/PikminBloomApp/comments/1qy0ai6/why_cant_i_get_snow_pikmin/']]),
  entry('레어 데코 · 선물 탐험','수집 진척',
    '대상 카테고리의 일반 데코를 모두 모으면 레어 레벨이 열려요. 같은 종류의 모종을 뽑거나 데코를 얻거나 피크민을 야생으로 보내 포인트를 모으세요. 레벨 2부터 같은 종류의 일반 데코피크민을 레어 선물 탐험에 보낼 수 있어요. 길거리 외 대상은 레스토랑·카페·약국·숲·물가·역·슈퍼마켓·베이커리·미용실·공원·경기장이에요.',
    [['공식 도움말 · 레어 데코','https://scopelyexplore.helpshift.com/hc/en/11-pikmin-bloom/faq/2156-what-are-rare-decor-pikmin/']]),
];
