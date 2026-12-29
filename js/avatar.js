/* =========================================================
   캐릭터 그림 부품 (이 파일 하나만 바꾸면 그림체 전체가 바뀝니다)
   - 학생이 고른 값(성별·피부·헤어·눈·입·액세서리·학교)은
     따로 저장되므로, 이 파일을 새 그림체로 교체해도 선택값은 유지됩니다.
   - 사용법: Avatar.svg(선택값, 크기px) → SVG 문자열
   ========================================================= */
(function () {
  let uid = 0;
  const INK = '#23264A';
  const CREAM = '#F4EEDC';

  function svg(o, size) {
    o = o || {};
    size = size || 200;
    const n = ++uid;
    const hs = o.hairStyle || 'short';
    const eyes = o.eyes || 'round';
    const mouth = o.mouth || 'smile';
    const acc = o.acc || 'none';
    const art = o.art || '2d';
    const skin = o.skin || '#FFD9B8';
    const hair = o.hair || '#3A2E2A';
    const jacket = o.jacket || '#0E6B3A';
    const ini = String(o.initials || 'K').slice(0, 2).replace(/[^A-Za-z0-9]/g, '');
    const fs = ini.length === 1 ? 26 : 19;
    const blush = o.blush !== false;
    const female = (o.gender || 'm') === 'f';
    const gear = o.gear || {}; // 레벨 소품: hband(운동 헤어밴드) · shoes(운동화) · watch(스마트워치) · medal(메달)
    const S = 'stroke="' + INK + '" stroke-width="4"';
    const fx = art === 'pixel' ? 'url(#px' + n + ')' : art === '3d' ? 'url(#d3' + n + ')' : 'none';
    const w = size, h = Math.round(size * 1.2);
    const p = [];

    p.push('<svg viewBox="0 0 200 240" width="' + w + '" height="' + h + '" role="img" aria-label="학교 과잠을 입은 캐릭터">');
    p.push('<defs>' +
      '<filter id="px' + n + '" filterUnits="userSpaceOnUse" x="0" y="0" width="200" height="240" primitiveUnits="userSpaceOnUse">' +
      '<feFlood x="2" y="2" width="2" height="2" flood-color="#000"/><feComposite width="5" height="5"/><feTile result="grid"/>' +
      '<feComposite in="SourceGraphic" in2="grid" operator="in"/><feMorphology operator="dilate" radius="2.5"/></filter>' +
      '<filter id="d3' + n + '" filterUnits="userSpaceOnUse" x="0" y="0" width="200" height="240">' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="5" result="blur"/>' +
      '<feSpecularLighting in="blur" surfaceScale="6" specularConstant="0.75" specularExponent="22" lighting-color="#fff" result="spec"><fePointLight x="40" y="-40" z="160"/></feSpecularLighting>' +
      '<feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn"/>' +
      '<feOffset in="SourceAlpha" dx="0" dy="4" result="off"/><feGaussianBlur in="off" stdDeviation="3" result="offBlur"/>' +
      '<feComposite in="SourceAlpha" in2="offBlur" operator="out" result="rim"/>' +
      '<feFlood flood-color="' + INK + '" flood-opacity="0.28"/><feComposite in2="rim" operator="in" result="shade"/>' +
      '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/></feMerge>' +
      '<feComposite in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.32" k4="0"/></filter></defs>');
    p.push('<ellipse cx="100" cy="228" rx="54" ry="8" fill="' + INK + '" opacity="0.15"/>');
    p.push('<g filter="' + fx + '">');

    // 뒷머리
    if (hs === 'long') p.push('<path d="M40 90 C34 28 166 28 160 90 L166 152 C152 162 134 154 130 142 L70 142 C66 154 48 162 34 152 Z" fill="' + hair + '" ' + S + ' stroke-linejoin="round"/>');
    if (hs === 'bob') p.push('<path d="M38 96 C34 40 166 40 162 96 L164 132 C164 140 150 142 148 132 L146 104 L54 104 L52 132 C50 142 36 140 36 132 Z" fill="' + hair + '" ' + S + ' stroke-linejoin="round"/>');
    if (hs === 'pony') p.push('<ellipse cx="160" cy="66" rx="20" ry="28" fill="' + hair + '" ' + S + '/><circle cx="146" cy="52" r="7" fill="#FF6F59" stroke="' + INK + '" stroke-width="3"/>');

    // 다리·신발
    p.push('<rect x="72" y="194" width="22" height="30" rx="10" fill="#3B3F66" ' + S + '/><rect x="106" y="194" width="22" height="30" rx="10" fill="#3B3F66" ' + S + '/>');
    if (gear.shoes) {
      // 운동화: 빨간 갑피 + 흰 밑창 + 줄무늬
      [80, 120].forEach((x) => p.push('<path d="M' + (x - 17) + ' 226 C' + (x - 17) + ' 212 ' + (x + 6) + ' 212 ' + (x + 17) + ' 222 L' + (x + 17) + ' 227 Z" fill="#FF6F59" ' + S + ' stroke-linejoin="round"/>' +
        '<rect x="' + (x - 19) + '" y="225" width="38" height="7" rx="3.5" fill="#fff" ' + S.replace('4"', '3"') + '/>' +
        '<path d="M' + (x - 6) + ' 216 l6 6 M' + (x + 1) + ' 215 l6 6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>'));
    } else p.push('<ellipse cx="80" cy="224" rx="16" ry="8" fill="#fff" ' + S + '/><ellipse cx="120" cy="224" rx="16" ry="8" fill="#fff" ' + S + '/>');
    // 팔
    p.push('<ellipse cx="56" cy="166" rx="13" ry="20" fill="' + CREAM + '" ' + S + ' transform="rotate(25 56 166)"/><circle cx="47" cy="185" r="9" fill="' + skin + '" ' + S + '/>');
    p.push('<ellipse cx="144" cy="166" rx="13" ry="20" fill="' + CREAM + '" ' + S + ' transform="rotate(-25 144 166)"/><circle cx="153" cy="185" r="9" fill="' + skin + '" ' + S + '/>');
    // 소품(손목): 왼손목 스마트워치
    // 과잠
    p.push('<rect x="60" y="138" width="80" height="66" rx="26" fill="' + jacket + '" ' + S + '/>');
    p.push('<rect x="64" y="190" width="72" height="9" rx="4" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.5"/><line x1="66" y1="194.5" x2="134" y2="194.5" stroke="' + jacket + '" stroke-width="2.5"/>');
    p.push('<path d="M82 139 L100 158 L118 139" fill="none" stroke="' + INK + '" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M82 139 L100 158 L118 139" fill="none" stroke="' + CREAM + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>');
    p.push('<line x1="100" y1="160" x2="100" y2="189" stroke="' + INK + '" stroke-width="2.5"/><circle cx="100" cy="168" r="2.2" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.5"/><circle cx="100" cy="180" r="2.2" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.5"/>');
    p.push('<text x="121" y="182" text-anchor="middle" font-family="Jua, sans-serif" font-size="' + fs + '" fill="#fff" stroke="' + INK + '" stroke-width="3" paint-order="stroke" stroke-linejoin="round">' + ini + '</text>');
    if (gear.watch) p.push('<g transform="translate(3 -2)"><rect x="40" y="171" width="18" height="9" rx="3" fill="#23264A" transform="rotate(25 49 175)"/><rect x="43" y="168" width="13" height="14" rx="4" fill="#2EC4A0" stroke="#23264A" stroke-width="3" transform="rotate(25 49 175)"/><path d="M46 175 h2 l1.5 -3 2 5 1.5 -2 h1" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" transform="rotate(25 49 175)"/></g>');
    // 소품(가슴): 금메달
    if (gear.medal) p.push('<path d="M86 140 L97 170 M114 140 L103 170" stroke="#FF6F59" stroke-width="7" stroke-linecap="round"/>' +
      '<circle cx="100" cy="176" r="12" fill="#FFC93C" ' + S.replace('4"', '3.5"') + '/><path d="M100 169 l2 4.5 5 .6 -3.7 3.4 1 5 -4.3 -2.5 -4.3 2.5 1 -5 -3.7 -3.4 5 -.6z" fill="#fff"/>');
    // 얼굴
    p.push('<circle cx="100" cy="88" r="58" fill="' + skin + '" ' + S + '/>');
    // 앞머리
    if (hs === 'short' || hs === 'bob' || hs === 'pony' || hs === 'long') p.push('<path d="M38 92 C30 4 170 4 162 92 C154 74 138 64 124 64 C118 76 102 80 88 76 C80 74 74 70 72 64 C58 70 46 80 38 92 Z" fill="' + hair + '" ' + S + ' stroke-linejoin="round"/>');
    if (hs === 'side') p.push('<path d="M38 92 C30 4 170 4 162 92 C156 72 142 56 116 52 C100 64 72 72 38 92 Z" fill="' + hair + '" ' + S + ' stroke-linejoin="round"/>');
    if (hs === 'curly') p.push('<path d="M38 94 C24 72 34 38 60 32 C66 14 92 10 102 22 C114 8 142 14 146 32 C168 40 176 72 162 94 C154 76 132 68 100 70 C70 68 50 76 38 94 Z" fill="' + hair + '" ' + S + ' stroke-linejoin="round"/>');
    // 액세서리(머리)
    if (acc === 'band') p.push('<path d="M42 70 C70 50 130 50 158 70 L156 82 C128 64 72 64 44 82 Z" fill="' + jacket + '" ' + S + ' stroke-linejoin="round"/>');
    if (acc === 'cap') p.push('<path d="M40 78 C40 14 160 14 160 78 Z" fill="' + jacket + '" ' + S + ' stroke-linejoin="round"/><ellipse cx="100" cy="78" rx="66" ry="9" fill="' + jacket + '" ' + S + '/><circle cx="100" cy="24" r="5" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3"/>');
    // 소품(머리): 운동 헤어밴드 (과잠과 같은 학교 색 + 흰 줄)
    if (gear.hband) p.push('<path d="M41 72 C70 50 130 50 159 72 L157 86 C128 66 72 66 43 86 Z" fill="' + jacket + '" ' + S + ' stroke-linejoin="round"/>' +
      '<path d="M44 78 C72 58 128 58 156 78" fill="none" stroke="' + CREAM + '" stroke-width="3"/>');
    // 눈
    if (eyes === 'round') p.push('<ellipse cx="78" cy="98" rx="7" ry="9" fill="' + INK + '"/><ellipse cx="122" cy="98" rx="7" ry="9" fill="' + INK + '"/><circle cx="80" cy="95" r="2.6" fill="#fff"/><circle cx="124" cy="95" r="2.6" fill="#fff"/>');
    if (eyes === 'happy') p.push('<path d="M70 100 Q78 89 86 100" fill="none" ' + S + ' stroke-linecap="round"/><path d="M114 100 Q122 89 130 100" fill="none" ' + S + ' stroke-linecap="round"/>');
    if (eyes === 'spark') p.push('<ellipse cx="78" cy="98" rx="9" ry="11" fill="' + INK + '"/><ellipse cx="122" cy="98" rx="9" ry="11" fill="' + INK + '"/><circle cx="81" cy="94" r="3.4" fill="#fff"/><circle cx="125" cy="94" r="3.4" fill="#fff"/><circle cx="75" cy="102" r="1.8" fill="#fff"/><circle cx="119" cy="102" r="1.8" fill="#fff"/>');
    if (female && eyes !== 'happy') p.push('<path d="M69 92 L63 88 M131 92 L137 88" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>');
    if (acc === 'glasses') p.push('<circle cx="78" cy="98" r="15" fill="#fff" fill-opacity="0.25" stroke="' + INK + '" stroke-width="3.5"/><circle cx="122" cy="98" r="15" fill="#fff" fill-opacity="0.25" stroke="' + INK + '" stroke-width="3.5"/><path d="M93 97 Q100 92 107 97" fill="none" stroke="' + INK + '" stroke-width="3.5"/>');
    if (blush) p.push('<ellipse cx="64" cy="116" rx="10" ry="6" fill="#FF8FA0" opacity="0.55"/><ellipse cx="136" cy="116" rx="10" ry="6" fill="#FF8FA0" opacity="0.55"/>');
    // 입
    if (mouth === 'smile') p.push('<path d="M90 114 Q100 126 110 114" fill="#FF6F59" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>');
    if (mouth === 'grin') p.push('<path d="M85 112 Q100 134 115 112 Z" fill="#FF6F59" stroke="' + INK + '" stroke-width="3.5" stroke-linejoin="round"/><path d="M88 114 L112 114" stroke="#fff" stroke-width="3"/>');
    if (mouth === 'calm') p.push('<path d="M93 117 Q100 122 107 117" fill="none" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>');

    p.push('</g></svg>');
    return p.join('');
  }

  window.Avatar = { svg: svg, style: 'pastel-sticker-2d' };
})();
