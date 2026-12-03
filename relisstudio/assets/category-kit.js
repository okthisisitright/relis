(function () {
  'use strict';
  const rasters = globalThis.RelisRaster;
  const box = ([x, y, width, height]) => ({ x, y, width, height });
  const version = 'relis-frames-1';
  const finishes = [{ id: 'matte', name: 'As supplied' }];
  // Native coordinates. The last numbers are the trim under the art and the plate it belongs to.
  const frames = [
    ['r', 'R', 1121, 1403, 1278, [258, 1310, 461, 56], [151, 1308, 674, 59]],
    ['hr', 'HR', 1122, 1402, 1259, [223, 1294, 477, 60], [143, 1291, 636, 64], 'M72 1282H838L804 1316L789 1363H128Z'],
    ['sr', 'SR', 1122, 1402, 1260, [291, 1296, 361, 49], [253, 1290, 436, 58]],
    ['ssr', 'SSR', 1122, 1402, 1280, [208, 1305, 469, 59], [99, 1305, 689, 61]],
    ['ur', 'UR', 1122, 1402, 1248, [255, 1284, 449, 63], [170, 1278, 616, 73]],
    ['pie', 'Pie (π)', 1122, 1402, 1264, [347, 1292, 332, 49], [321, 1290, 386, 52]],
    ['xross', 'Xross', 1121, 1403, 1276, [280, 1294, 403, 59], [220, 1288, 520, 67]],
    ['infinity', 'Infinity', 1122, 1402, 1269, [242, 1295, 435, 57], [164, 1292, 588, 65]]
  ];
  const rarities = frames.map(([id, name], order) => ({ id, name, order, frame: rasters[id], defaultFinish: 'matte' }));
  globalThis.RelisCategories = frames.map(([id, label, width, height, windowBottom, patch, plate, backing]) => ({
    id, label, width, height, version, rarities, finishes, frame: rasters[id],
    artwork: { bounds: { x: 0, y: 0, width, height: windowBottom }, fromFrame: true },
    nameplate: { patch: box(patch), backing, color: '#fefefe' },
    text: { name: { box: box(plate), family: '"Studio Sans", "Noto Sans", sans-serif', align: 'center', verticalAlign: 'middle', size: 51,
      minSize: 20, lines: 1, padding: 5, weight: 700, color: '#191619' } }
  }));
})();
