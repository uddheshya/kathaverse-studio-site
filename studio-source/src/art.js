const defs = id =>
  '<defs>' +
  '<linearGradient id="' +
  id +
  'sky" x2="0.85" y2="1"><stop stop-color="#382c74"/><stop offset=".58" stop-color="#a767a3"/><stop offset="1" stop-color="#f8b479"/></linearGradient>' +
  '<radialGradient id="' +
  id +
  'metal" cx=".27" cy=".2" r=".88"><stop stop-color="#fff1c9"/><stop offset=".22" stop-color="#f1aa58"/><stop offset=".65" stop-color="#a34e33"/><stop offset="1" stop-color="#542c45"/></radialGradient>' +
  '<radialGradient id="' +
  id +
  'eye" cx=".3" cy=".22" r=".9"><stop stop-color="#d4ffff"/><stop offset=".22" stop-color="#53dbe6"/><stop offset=".56" stop-color="#187d99"/><stop offset="1" stop-color="#12324e"/></radialGradient>' +
  '<linearGradient id="' +
  id +
  'night" x2=".8" y2="1"><stop stop-color="#091425"/><stop offset=".52" stop-color="#244564"/><stop offset="1" stop-color="#7a9aab"/></linearGradient>' +
  '<radialGradient id="' +
  id +
  'chrome" cx=".32" cy=".22" r=".84"><stop stop-color="#f4ffff"/><stop offset=".16" stop-color="#a9d7e8"/><stop offset=".34" stop-color="#5c859f"/><stop offset=".46" stop-color="#e5fbff"/><stop offset=".54" stop-color="#526f83"/><stop offset=".74" stop-color="#182e46"/><stop offset=".91" stop-color="#66a3c5"/><stop offset="1" stop-color="#182a41"/></radialGradient>' +
  '<linearGradient id="' +
  id +
  'dawn" x2=".8" y2="1"><stop stop-color="#55498d"/><stop offset=".48" stop-color="#e98da7"/><stop offset="1" stop-color="#ffda92"/></linearGradient>' +
  '<linearGradient id="' +
  id +
  'castle" x2="1" y2=".7"><stop stop-color="#fff3c6"/><stop offset=".55" stop-color="#e5a8ae"/><stop offset="1" stop-color="#7f649e"/></linearGradient>' +
  '<filter id="' +
  id +
  'blur"><feGaussianBlur stdDeviation="10"/></filter>' +
  '<filter id="' +
  id +
  'grain"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>' +
  '</defs>';

function stars(id, count, color) {
  return Array.from({ length: count }, (_, i) => {
    const x = (i * 73 + 19) % 400,
      y = (i * 37 + 11) % 124,
      r = i % 7 === 0 ? 1.15 : 0.55;
    return (
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      color +
      '" opacity="' +
      (0.25 + (i % 5) * 0.13) +
      '"/>'
    );
  }).join('');
}
const art = {
  stylized: id =>
    '<rect width="400" height="200" fill="url(#' +
    id +
    'sky)"/>' +
    stars(id, 37, '#fff1d7') +
    '<circle cx="62" cy="51" r="19" fill="#ffd5a8" opacity=".88"/><ellipse cx="62" cy="53" rx="31" ry="5" transform="rotate(-19 62 53)" fill="none" stroke="#ffe4bd" stroke-width="2" opacity=".7"/>' +
    '<path d="M0 145 38 112 68 130 111 99 154 132 200 103 253 132 305 98 355 126 400 101V200H0Z" fill="#624776"/>' +
    '<path d="M0 156Q55 130 100 151T198 143T300 140T400 137V200H0Z" fill="#75516f"/>' +
    '<path d="M0 172Q100 145 195 171T400 150V200H0Z" fill="#382f55"/>' +
    '<ellipse cx="228" cy="184" rx="63" ry="10" fill="#241f43" opacity=".6"/>' +
    '<path d="M190 148Q175 155 169 178" stroke="#653a47" stroke-width="16" stroke-linecap="round" fill="none"/><path d="M266 148Q282 154 288 173" stroke="#814442" stroke-width="16" stroke-linecap="round" fill="none"/>' +
    '<path d="M192 143Q228 128 264 143L271 177Q230 196 185 177Z" fill="url(#' +
    id +
    'metal)"/>' +
    '<rect x="211" y="149" width="35" height="22" rx="7" fill="#713d48"/><path d="M218 161h7l4-6 5 10 4-5h3" fill="none" stroke="#7af7e7" stroke-width="2"/>' +
    '<path d="M228 58v-9" stroke="#eab778" stroke-width="4"/><circle cx="228" cy="46" r="5" fill="#7bf3e4"/>' +
    '<rect x="176" y="79" width="105" height="64" rx="25" fill="url(#' +
    id +
    'metal)"/><rect x="183" y="86" width="91" height="47" rx="19" fill="#563747"/>' +
    '<ellipse cx="206" cy="108" rx="15" ry="17" fill="url(#' +
    id +
    'eye)"/><ellipse cx="250" cy="108" rx="15" ry="17" fill="url(#' +
    id +
    'eye)"/>' +
    '<circle cx="201" cy="101" r="4" fill="#e8ffff"/><circle cx="245" cy="101" r="4" fill="#e8ffff"/><path d="M220 128q8 5 16 0" stroke="#f5b783" stroke-width="2" fill="none" stroke-linecap="round"/>',
  cinematic: id =>
    '<rect width="400" height="200" fill="url(#' +
    id +
    'night)"/>' +
    stars(id, 24, '#c9f3ff') +
    '<ellipse cx="260" cy="71" rx="90" ry="65" fill="#79bcda" opacity=".22" filter="url(#' +
    id +
    'blur)"/>' +
    '<path d="M0 130 48 104 80 121 124 91 163 122 212 104 265 123 322 94 400 126V200H0Z" fill="#294356"/>' +
    Array.from({ length: 20 }, (_, i) => {
      const x = i * 22 - 8,
        h = 17 + ((i * 31) % 53);
      return (
        '<rect x="' +
        x +
        '" y="' +
        (166 - h) +
        '" width="17" height="' +
        h +
        '" fill="' +
        (i % 2 ? '#20374a' : '#304b60') +
        '"/><path d="M' +
        (x + 4) +
        ' ' +
        (171 - h) +
        'v' +
        (h - 8) +
        '" stroke="#8cc8db" stroke-width="1" stroke-dasharray="2 4" opacity=".65"/>'
      );
    }).join('') +
    '<path d="M0 180 184 156 400 180V200H0Z" fill="#122335"/><path d="m0 195 184-39 216 39M80 200l104-44 96 44" stroke="#54758a" fill="none" opacity=".7"/>' +
    '<ellipse cx="221" cy="152" rx="57" ry="7" fill="#0b1b2a" opacity=".7"/><circle cx="221" cy="85" r="49" fill="url(#' +
    id +
    'chrome)"/>' +
    '<ellipse cx="221" cy="85" rx="62" ry="11" transform="rotate(-16 221 85)" fill="none" stroke="#9ae6f5" stroke-width="2" opacity=".8"/>',
  fairytale: id =>
    '<rect width="400" height="200" fill="url(#' +
    id +
    'dawn)"/>' +
    stars(id, 28, '#fff4c7') +
    '<circle cx="308" cy="52" r="24" fill="#ffe3a8"/><path d="M0 140Q50 102 98 132T196 125T302 121T400 117V200H0Z" fill="#966c9a"/>' +
    '<path d="M0 158Q64 128 122 147T244 141T400 136V200H0Z" fill="#6b5485"/>' +
    '<g fill="url(#' +
    id +
    'castle)"><path d="M152 104h95v62h-95z"/><path d="M137 89h24v75h-24zM242 86h23v79h-23zM175 70h28v94h-28zM211 83h23v83h-23z"/></g>' +
    '<g fill="#6b447e"><path d="m132 90 17-31 17 31zM237 87l16-31 17 31zM168 71l21-38 21 38zM205 84l18-31 18 31z"/></g>' +
    '<g fill="#ffe7a8"><path d="M181 95q8-16 15 0v12h-15zM143 112q5-10 10 0v9h-10zM248 110q5-10 10 0v9h-10zM214 106q5-10 10 0v9h-10z"/></g>' +
    '<path d="M187 164v-17q11-20 22 0v17" fill="#80547c"/><path d="M0 180q80-30 154-14t125-7t121 6v35H0Z" fill="#473e6c"/>' +
    '<path d="M179 200q-6-18 23-34 12 19 45 34" fill="#d299a3" opacity=".75"/>',
  anime: id =>
    '<rect width="400" height="200" fill="url(#' +
    id +
    'sky)"/>' +
    '<circle cx="287" cy="65" r="32" fill="#ffdb99"/><path d="M0 38q40 1 68 10t81 1M213 26q39 4 76 0t111 5" fill="none" stroke="#ffe0b7" stroke-width="6" opacity=".58"/>' +
    '<path d="M0 124 34 117 34 100 61 100 61 123 84 116 84 95 111 95 111 115 137 107 137 128 161 120 161 103 185 103 185 128 220 113 220 98 241 98 241 124 271 118 271 103 300 103 300 119 333 108 333 92 357 92 357 112 400 100V200H0Z" fill="#71537c"/>' +
    '<path d="M0 148 400 126V200H0Z" fill="#483956"/><path d="M0 154 400 132M0 169l400-25" stroke="#a06a83" stroke-width="2"/>' +
    '<path d="M58 0v151M45 32h28M44 43h29M58 34Q182 63 400 45M58 44Q188 79 400 58" stroke="#4c365b" stroke-width="2" fill="none"/>' +
    '<path d="M228 161q-8-23 0-37 6-14 20-14 18 2 19 20l-5 28 16 29-10 13h-53l-2-19z" fill="#2c2944"/>' +
    '<path d="M226 125q8-20 28-14l13 11-13-3-9 10-11 9z" fill="#342d4c"/><path d="m236 135 8 13 12 4 8-12-4-13-12 6z" fill="#eaa797"/>' +
    '<path d="M227 158q17 10 32-3l10 18-12 12-34-5z" fill="#665487"/><path d="M221 179q-17 4-26 21h80l-12-22z" fill="#292a46"/>',
};
export function artwork(type) {
  const id = type + '-';
  return (
    '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' +
    defs(id) +
    art[type](id) +
    '<rect width="400" height="200" filter="url(#' +
    id +
    'grain)" opacity=".055" style="mix-blend-mode:soft-light"/></svg>'
  );
}

