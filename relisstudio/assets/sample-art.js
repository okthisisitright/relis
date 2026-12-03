/* Original Ash Meridian demonstration artwork, not a production frame. */
(function () {
  'use strict';
  const svg = (width, height, viewBox, body) => `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${body}</svg>`
  )}`;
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
  globalThis.RelisSample = { image: sample, fileName: 'ash-meridian-artwork.png', name: 'Ash Meridian' };
})();
