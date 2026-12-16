// 맵 자료. 그림은 assets/<이름>/ 에 있고, 여기에는 색·안개·놓을 것만 적는다
// sky: [밝기, 진하기, 지평선 안개 세기], fog: 먼 곳의 색, haze: 안개 짙기
export const MAPS = {
  meadow: { name: '들판', icon: '🌼', road: 'road', trees: true, grass: true, clouds: 70, sky: [1.5, 1.3, .9], fog: [.46, .66, .98], haze: .00014, horizon: .1 },
};
