// 에픽하이 곡 목록과 필터 태그.
// mood: 신남 · 설렘 · 차분 · 울적 · 위로
// weather: 맑음 · 흐림 · 비 · 눈
// time: 아침 · 오후 · 저녁 · 새벽
// yt 는 전곡 재생용 YouTube 영상 ID(공식 채널), q 는 iTunes(US 스토어) 검색어, match 는 트랙 이름의 앞부분, title 은 화면에 쓰는 이름.
export const SONGS = [
  { title: "Fly", yt: "sHqLlyBlmQI", q: "Epik High Fly", match: "fly", mood: ["신남", "위로"], weather: ["맑음"], time: ["아침", "오후"] },
  { title: "우산 (feat. 윤하)", yt: "oSC47Yp-Hpg", q: "Epik High Umbrella", match: "우산", mood: ["울적", "차분"], weather: ["비"], time: ["저녁", "새벽"] },
  { title: "Love Love Love", yt: "qdr0fZbuffY", q: "Epik High Love Love Love", match: "love love love", mood: ["설렘", "신남"], weather: ["맑음"], time: ["오후"] },
  { title: "Fan", yt: "eINjPkO7w4M", q: "Epik High Fan", match: "fan", mood: ["신남"], weather: ["맑음"], time: ["오후", "저녁"] },
  { title: "One (feat. 지선)", yt: "OpTKLNjUdwQ", q: "Epik High One Jisun", match: "one (feat", mood: ["울적"], weather: ["흐림", "비"], time: ["저녁"] },
  { title: "춥다 (feat. 이하이)", yt: "CyFrK4tL-SM", q: "Epik High Its Cold", match: "it's cold", mood: ["설렘", "위로"], weather: ["눈"], time: ["저녁", "새벽"] },
  { title: "UP (feat. 박봄)", yt: "9EIYWmRkeRE", q: "Epik High Up Park Bom", match: "up (feat", mood: ["신남"], weather: ["맑음"], time: ["오후"] },
  { title: "Don't Hate Me", yt: "u2ePT5OlZ7o", q: "Epik High Dont Hate Me", match: "don't hate me", mood: ["신남"], weather: ["맑음"], time: ["아침", "오후"] },
  { title: "빈차 (feat. 오혁)", yt: "pTD9Jysi3_g", q: "Epik High Home Is Far Away", match: "home is far away", mood: ["차분", "울적"], weather: ["비", "흐림"], time: ["새벽"] },
  { title: "Happen Ending", yt: "Hm5yvTFA53c", q: "Epik High Happen Ending", match: "happen ending (feat", mood: ["울적"], weather: ["흐림"], time: ["새벽", "저녁"] },
  { title: "Spoiler", yt: "M8GUlNNXBVg", q: "Epik High Spoiler", match: "spoiler", mood: ["신남", "설렘"], weather: ["맑음"], time: ["오후"] },
  { title: "연애소설 (feat. 아이유)", yt: "Z3INNjAEqHk", q: "Epik High Love Story IU", match: "love story", mood: ["설렘", "차분"], weather: ["맑음", "흐림"], time: ["저녁"] },
  { title: "No Different (feat. Yuna)", yt: "hYU1dECTkS4", q: "Epik High No Different", match: "no different", mood: ["위로"], weather: ["맑음"], time: ["아침"] },
  { title: "Here Come the Regrets (feat. 이하이)", yt: "kJu0n2iyTiQ", q: "Epik High Here Come the Regrets", match: "here come the regrets", mood: ["울적", "차분"], weather: ["비"], time: ["새벽"] },
  { title: "술이 달다 (feat. Crush)", yt: "47Vz-ptyKbQ", q: "Epik High Lovedrunk", match: "lovedrunk", mood: ["위로", "차분"], weather: ["흐림", "눈"], time: ["저녁", "새벽"] },
  { title: "Lost One (feat. 김종완)", yt: "LvofNApz01I", q: "Epik High Lost One", match: "lost one", mood: ["울적", "위로"], weather: ["비", "눈"], time: ["새벽"] },
  { title: "Run", yt: "TGFnq7k6t10", q: "Epik High Run", match: "run", mood: ["신남", "위로"], weather: ["흐림"], time: ["아침"] },
  { title: "Map the Soul", yt: "MZbxsM9RUtU", q: "Epik High Map the Soul", match: "map the soul (feat. myk)", mood: ["차분"], weather: ["흐림"], time: ["새벽", "아침"] },
  { title: "Eternal Sunshine", yt: "YjdDC5Upyy8", q: "Epik High Eternal Sunshine", match: "eternal sunshine", mood: ["위로", "설렘"], weather: ["맑음"], time: ["아침"] },
  { title: "Paris (feat. 지선)", yt: "XEsfzAgdzlM", q: "Epik High Paris Jisun", match: "paris", mood: ["설렘"], weather: ["맑음", "흐림"], time: ["저녁"] },
  { title: "Gray So Gray (feat. 윤하)", yt: "qYFc7mGe268", q: "Epik High Gray So Gray", match: "gray so gray", mood: ["차분", "울적"], weather: ["흐림", "비"], time: ["오후"] },
  { title: "바보 (feat. 범키)", yt: "QEhhDRftwEw", q: "Epik High 바보 BUMKEY", match: "바보", mood: ["울적"], weather: ["눈", "흐림"], time: ["저녁"] },
  { title: "We Fight Ourselves (feat. 윤하)", yt: "U9yZzmUntQs", q: "Epik High We Fight Ourselves", match: "we fight ourselves", mood: ["울적", "위로"], weather: ["비"], time: ["새벽"] },
  { title: "Eyes Nose Lips (feat. 태양)", yt: "qhc_UpS6U3Y", q: "Epik High Eyes Nose Lips", match: "eyes nose lips", mood: ["차분"], weather: ["흐림", "눈"], time: ["저녁"] },
  { title: "New Beautiful", yt: "VfgOKUzXxDk", q: "Epik High New Beautiful", match: "new beautiful", mood: ["위로"], weather: ["맑음"], time: ["아침", "오후"] },
  { title: "End of the World (feat. GSoul)", yt: "FB2GuBS9Ya0", q: "Epik High End of the World", match: "end of the world", mood: ["신남"], weather: ["흐림"], time: ["오후", "저녁"] },
];
