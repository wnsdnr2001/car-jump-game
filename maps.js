// 맵 자료. 그림은 assets/<이름>/ 에 있고, 여기에는 색·안개·놓을 것만 적는다
// sky: [밝기, 진하기, 지평선 안개 세기], fog: 먼 곳의 색, haze: 안개 짙기
// side: 땅 위에서 좌우로 갈 수 있는 폭(m). 하늘에서는 끝이 없다
// road: 길바닥 그림, surface: 떨어지는 곳(water 바다, mud 진흙), piles: 땅에 쌓을 것(things.js), dust: 먼지 색
export const MAPS = {
  meadow: { name: '들판', side: 44, icon: '🌼', road: 'road', trees: true, grass: true, clouds: 70, sky: [1.5, 1.3, .9], fog: [.46, .66, .98], haze: .00014, horizon: .1 },
  sea: { name: '바다', side: 70, icon: '🏝️', road: 'road', trees: true, grass: true, clouds: 60, sky: [1.25, 1.12, .75], fog: [.5, .74, .98], haze: .00007, horizon: .07, sea: true, clear: .42, water: [.006, .1, .15], surface: 'water', dust: [.75, .9, .95],
    piles: ['ducks', 'boxes', 'balls', 'drums', 'ducks', 'car', 'tower', 'balls', 'pins', 'ducks', 'crates'] },
  mud: { name: '진흙', side: 44, icon: '🚜', road: 'dirt', curb: false, railColor: 0x5d4128, railMetal: 0, trees: true, grass: true, clouds: 46, sky: [1.3, 1.7, .7], fog: [.5, .62, .78], haze: .00012, horizon: .1, tint: [1.14, 1.03, .9], treeTint: [1.12, 1.16, .9], wet: 1, surface: 'mud', dust: [.17, .1, .05], roadDust: true,
    piles: ['tyres', 'bales', 'drums', 'tyres', 'car', 'tower', 'boxes', 'bales', 'pins', 'tyres', 'crates'] },
  city: { name: '도시', side: 32, icon: '🌆', road: 'road', city: true, trees: true, clouds: 34, sky: [1.05, 1.75, .8], env: 1.9, fog: [1, .56, .34], haze: .00024, horizon: .26, wet: .75, shade: [.4, .42, .52], dust: [.5, .46, .42],
    piles: ['boxes', 'car', 'cones', 'tower', 'car', 'drums', 'boxes', 'cones', 'pins', 'car', 'crates', 'balls'] },
  snow: { name: '눈 산', side: 44, icon: '⛄', road: 'snowroad', trees: true, clouds: 54, sky: [1.3, 1.15, .85], fog: [.62, .78, 1], haze: .00012, horizon: .1, grit: .16, snowfall: 900, shade: [.5, .58, .74], water: [.02, .12, .17], dust: [.86, .91, .98], roadDust: true,
    piles: ['snowmen', 'ice', 'snowmen', 'pins', 'car', 'ice', 'snowmen', 'drums', 'balls', 'snowmen', 'tower'] },
  moon: { name: '달나라', side: 44, air: ['drone', 'balloon', 'ring', 'coins', 'drone', 'ring', 'balloon', 'coins'], icon: '🌙', road: 'moonroad', curb: false, base: true, earth: [.42, .36, 46], clouds: 0, sky: [1.5, 1.2, 0], env: 1.1, fog: [.012, .014, .022], haze: .00002, horizon: .02, grit: .55, shade: [.1, .105, .13], dust: [.42, .41, .4], roadDust: true,
    piles: ['rockets', 'rocks', 'drums', 'rockets', 'car', 'rocks', 'balls', 'rockets', 'boxes', 'rocks', 'tower'] },
};
