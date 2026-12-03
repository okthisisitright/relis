/* Original temporary assets. Replace this bundle or load a new manifest after it. */
(function () {
  'use strict';
  const svg = (width, height, viewBox, body) => `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${body}</svg>`
  )}`;
  const mask = 'M103 60H647L699 112V756L652 803H98L51 756V112Z';
  const outer = 'M44 3H706L747 44V1006L706 1047H44L3 1006V44Z';
  const frame = svg(1500, 2100, '0 0 750 1050', `
    <defs><pattern id="dots" width="13" height="17" patternUnits="userSpaceOnUse">
      <path fill="#d3b08a" opacity=".16" d="M1 9h1v1H1zm9 6h1v1h-1zM6 1h1v1H6z"/>
      <path fill="#151311" opacity=".8" d="M3 3h1v1H3zm6 7h1v1H9z"/>
    </pattern></defs>
    <path fill="#27241f" fill-rule="evenodd" d="${outer} ${mask}"/>
    <path fill="url(#dots)" fill-rule="evenodd" d="${outer} ${mask}"/>
    <path fill="none" stroke="#b39768" stroke-width="2" d="${outer}"/>
    <path fill="none" stroke="#756247" d="M50 15H700L735 50V1000L700 1035H50L15 1000V50Z"/>
    <path d="M98 52H652L708 108V761L657 812H93L42 761V108Z" fill="none" stroke="#d4ad71" stroke-width="2"/>
    <path d="M28 850H722M28 978l23 23h648l23-23M105 882v-13h23m493 0h23v13M579 880v89" fill="none" stroke="#8e795a" stroke-width="1.5"/>
    <path d="M58 40V73M42 56H74M692 40V73M676 56H708M96 37H275M475 37H654M96 1018H275M475 1018H654M96 830H275M475 830H654" fill="none" stroke="#d1a36e" stroke-width="2"/>
    <path d="${Array.from({length:11},(_,i)=>[30,824,1012].map(y=>`M${305+i*14} ${y}v${i===5?15:9}`).join(' ')).join(' ')}" stroke="#d1a36e" stroke-width="2"/>
    <path d="${Array.from({length:12},(_,i)=>[26,714].map(x=>`M${x} ${276+i*12}h${i%3===0?10:6}M${x} ${553+i*12}h${i%3===0?10:6}`).join(' ')).join(' ')}" stroke="#d1a36e" stroke-width="1.5"/>
    <path d="M30 146v105m0 174v105m0 177v34m690-595v105m0 174v105m0 177v34" fill="none" stroke="#736046"/>
  `);
  const peaks = 'M0 634L77 566l45 10 57-75 36 12 52-72 28 18 81-116 27-31 51 59 27 13 42 47 30-3 71 60 19-5 81 75 26-5v280H0Z';
  const sample = svg(1152, 1320, '0 0 768 880', `
    <defs>
      <pattern id="grain" width="41" height="43" patternUnits="userSpaceOnUse">
      <path d="M3 14l9-2m4 10 5-3m6-12 4 2m4 21-4 4m-26 3h2m8 3 4-1m7-22h2m10 9h2m-39 5h5" fill="none" stroke="#423628" stroke-width="1" opacity=".22"/>
      <path d="M7 8h2m10-4h2m-5 28 9-4m4 12h5M34 6l3 2m3 11-4 3" fill="none" stroke="#edd09d" opacity=".38"/>
      </pattern>
      <pattern id="hatch" width="7" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(33)"><path d="M1 1v5M4 8v2" stroke="#1e1d19" opacity=".5"/></pattern>
    </defs>
    <path fill="#d4b58a" d="M0 0h768v880H0z"/>
    <circle cx="391" cy="302" r="226" fill="#b95331"/>
    <path d="M0 570l89-31 40-28 42 1 38-48 29 9 24-28 41 17 31-22 62 25 70-14 37 37 61 17 27-20 78 27 49 28 50 2V880H0Z" fill="#967859"/>
    <path fill="#292721" d="${peaks}"/>
    <path fill="#d2b184" d="M403 312l-24 52 7 21-42 73 13-7 49-51 12 25-13 22 31-22-5-23 18-22-34-37zM380 378l-46 73-42 30-52 7-24 23-31-3-55 82 42-16 38-37 37 6 52-36 40-9-4-8 36-71zM444 381l39 37 25 42 34 17-13-23-15-7-34-54zM540 436l34 46 42 35 14 26 26-9 27 25 57 17-16-19-31-7-38-43-24 3-32-18-24-29z"/>
    <path fill="#b8946b" d="M0 688l107-56 18 2 63-31 24-20 48 7 61-37 17 10 61-48 33 11 19-20 49-16 79 35 21-2 54 37 60 8 54 47v66l-43-36-62-24-53-4-43-28-38 8-47-30-20 17-42 3-43 42-27-11-33 5-78 41-26-4-64 52-58 8-101 61z"/>
    <path fill="#20211e" d="M0 843l62-68 33 11 90-51 44-9 43-41 34 7 52-51 34 3 39-40 22 6 22-15 52 24 32-18 59 29 54 5 96 60v185H0Z"/>
    <path fill="#68604a" d="M0 880l128-86 33-6 32-32-13 26 45-27 48-37-13 31 19-9-32 34-54 28-49 4zM370 702l69-69 30-4 23 29-27-7-12 17-12-8-112 97zM523 626l99 38 24 25-42-7-19-23-14 9zM22 610l52-42 34 18-26 21-20-8z"/>
    <path d="${peaks}" fill="url(#hatch)" opacity=".55"/>
    <path fill="url(#grain)" d="M0 0h768v880H0z"/>
    <path fill="none" stroke="#524737" opacity=".5" stroke-width="1.2" d="M37 244l30-1 12-2 19 1m547 114 24-2 11 2 39-3M97 412h39m493-281 23-2 24 1M47 351l23-1"/>
  `);
  const gem = (outline, fill, geometry) => svg(96, 96, '0 0 96 96', `<g stroke="${outline}" stroke-width="2" stroke-linejoin="round" fill="${fill}">${geometry}</g>`);
  const rarities = [
    ['common', 'Common', 'matte', '#dfd5bf', '#595548', '<path d="M48 15 78 32v32L48 81 18 64V32Z"/><path fill="none" d="M48 25 69 37v22L48 71 27 59V37Z"/><circle cx="48" cy="48" r="5"/>'],
    ['uncommon', 'Uncommon', 'matte', '#b8d5ab', '#425e46', '<path d="M47 14 79 34 48 82 17 34Z"/><path fill="none" d="M17 34h62L48 62zm30-20 1 48v20"/>'],
    ['rare', 'Rare', 'chrome', '#bbd8e2', '#4c687a', '<path d="M48 13 81 48 48 83 15 48Z"/><path d="M48 26 69 48 48 70 27 48Z" fill="#7398ad"/><path fill="none" d="M48 13v13m0 44v13M15 48h12m42 0h12"/>'],
    ['epic', 'Epic', 'chrome', '#ede4d4', '#625d58', '<path d="M48 8 79 48 48 88 17 48Z"/><path d="M48 8v40H17Z" fill="#d6cab5"/><path d="M48 48h31L48 88Z" fill="#3b3937"/><path d="M48 8 61 48 48 88 36 48Z" opacity=".65"/><path d="M17 48h62"/>'],
    ['legendary', 'Legendary', 'gold-foil', '#f0d19a', '#8d6336', '<path d="M48 7 57 36 86 48 57 58 48 89 38 58 10 48 38 36Z"/><path d="M48 19v29H22l26 9v19l6-24 21-4-24-4Z" fill="#efd19c" stroke="none"/>'],
    ['mythic', 'Mythic', 'prismatic-holographic', '#e5c6f0', '#675176', '<path d="M24 23h48l13 25-13 25H24L11 48Z"/><path d="M48 13 72 48 48 83 24 48Z" fill="#9d7eac"/><path d="M48 34 59 48 48 62 37 48Z" fill="#e5cbea"/>'],
    ['paragon', 'Paragon', 'prismatic-holographic', '#eae1c9', '#9e856e', '<path d="m48 7 8 25 22-14-14 22 25 8-25 8 14 22-22-14-8 25-8-25-22 14 14-22-25-8 25-8-14-22 22 14Z"/><path d="M48 28 68 48 48 68 28 48Z" fill="#ccc6d7"/><path d="m48 35 13 13-13 13-13-13Z" fill="#f3e5d5"/>']
  ].map(([id, name, defaultFinish, outline, fill, geometry], order) => ({ id, name, defaultFinish, order, emblem: gem(outline, fill, geometry) }));
  const box = (x, y, width, height) => ({ x: x * 2, y: y * 2, width: width * 2, height: height * 2 });
  globalThis.RelisTemplate = {
    version: 'proof-1', label: 'Universal frame', kitLabel: 'Temporary kit', width: 1500, height: 2100, frame,
    artwork: { bounds: box(51, 60, 648, 743), path: mask.replace(/\d+/g, (number) => String(Number(number) * 2)) },
    emblem: box(598, 870, 103, 107),
    text: {
      name: { box: box(57, 867, 504, 72), family: '"Studio Sans", "Noto Sans", sans-serif', align: 'left', size: 92, minSize: 36, lines: 2, weight: 650, color: '#f0e2cd' },
      description: { box: box(57, 941, 502, 37), family: '"Studio Sans", "Noto Sans", sans-serif', align: 'left', size: 40, minSize: 26, lines: 2, weight: 400, color: '#cdbca4' }
    },
    rarities,
    finishes: [
      { id: 'matte', name: 'Matte', description: 'A flat, low-reflection surface.', palette: [] },
      { id: 'chrome', name: 'Chrome', description: 'A cool metallic reflection.', palette: ['#dde5ea00', '#dce9f137', '#fff3db08', '#edf1f551', '#dde5ea00'] },
      { id: 'gold-foil', name: 'Gold foil', description: 'A warm metallic reflection.', palette: ['#f5bf6900', '#d39d333d', '#ffeab96b', '#ffc26622', '#f5bf6900'] },
      { id: 'prismatic-holographic', name: 'Prismatic', description: 'A pastel spectrum that shifts with the pointer.', palette: ['#e2bdf000', '#cbbaff56', '#c6f6de50', '#fff0b174', '#feceeb5e', '#d7e5ff00'] }
    ],
    sample: { image: sample, fileName: 'ash-meridian-artwork.png', name: 'Ash Meridian', description: 'Field notes from the western range',
      rarity: 'epic', finish: 'matte', collection: 'Signal Atlas', subcollection: 'Western Range', series: 'Field Notes', tags: 'mountains, screenprint' }
  };
})();
