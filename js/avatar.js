/* =========================================================
   캐릭터 그림 부품 (이 파일 하나만 바꾸면 그림체 전체가 바뀝니다)
   - v0.5.0: 교수님이 고르신 ChatGPT 앱의 캐릭터 그림체로 교체
   - 학생이 고른 값(성별·피부·헤어·눈·입·학교)은 따로 저장되므로
     그림체를 바꿔도 선택값은 그대로 유지됩니다.
   - 사용법: Avatar.svg(선택값, 크기px) → SVG 문자열
   ========================================================= */
(function () {
  const INK = '#23264A';

  // 여학생 뒷머리
  const BACK = {
    bob: 'M27 62Q26 6 100 7Q174 6 173 62L178 110Q158 133 100 121Q42 133 22 110Z',
    long: 'M28 68Q25 6 100 6Q175 6 172 68L178 146Q146 166 100 147Q54 166 22 146Z',
    pony: '',
    wave: 'M27 63Q25 6 100 6Q175 6 173 63C166 88 198 93 175 119Q197 153 157 160Q145 171 126 147H74Q55 171 43 160Q3 153 25 119C2 93 34 88 27 63Z'
  };
  // 앞머리
  const FRONT = {
    bob: 'M29 103C12 -23 188 -23 171 103Q151 83 147 54L134 62L129 47L122 61H78L74 48L68 61L53 54Q48 85 29 103Z',
    long: 'M31 114C7 -23 190 -23 169 114Q146 93 143 56Q115 50 95 29Q80 59 52 65Q49 95 31 114Z',
    pony: 'M32 81C8 -15 192 -15 168 81Q145 65 143 46Q114 72 93 48L82 62L56 52Q49 72 32 81Z',
    wave: 'M30 118Q13 100 29 69C9 5 87 -4 106 12C136 -1 190 23 171 74Q188 101 165 118Q168 96 152 82L146 57Q121 54 109 33Q96 63 56 61Q57 79 40 90Z',
    short: 'M32 78Q20 31 56 21L48 12L76 15L91 4L103 13L132 6L128 15Q179 19 168 78L146 49L135 55L122 40L101 52L103 41L73 53L74 42L52 51Z',
    part: 'M32 78Q8 12 78 10Q90 10 95 20Q117 -2 149 15Q183 32 168 78L151 55Q111 63 96 33Q78 66 51 57Z',
    side: 'M32 78C4 -18 196 -18 168 78L147 53L143 65L129 56Q106 69 79 63L82 55L57 62L52 50Z',
    curly: 'M33 79Q10 67 23 47Q9 26 41 23Q43 4 71 13Q87 -5 107 10Q128 -1 142 16Q170 9 170 34Q192 49 168 78L151 53Q142 72 126 53Q113 73 97 52Q80 71 66 53Q53 67 45 54Z'
  };
  const EYES = {
    round: '<ellipse rx="5" ry="8" fill="' + INK + '"/><circle cy="-3" r="2" fill="#fff" stroke="none"/>',
    happy: '<path d="M-7 1Q0 -11 7 1" fill="none"/>',
    dot: '<circle r="5" fill="' + INK + '"/>',
    spark: '<ellipse rx="7" ry="9" fill="' + INK + '"/><circle cx="2" cy="-4" r="2.8" fill="#fff" stroke="none"/><circle cx="-2" cy="4" r="1.5" fill="#fff" stroke="none"/>'
  };
  const MOUTHS = {
    smile: '<path d="M91 101Q100 111 109 101" fill="none"/>',
    grin: '<path d="M90 100H110Q100 122 90 100" fill="#ff9595"/>',
    oh: '<circle cx="100" cy="104" r="5" fill="#ff9595"/>',
    calm: '<path d="M94 104H106" fill="none"/>'
  };

  function svg(o, size) {
    o = o || {};
    size = size || 200;
    const female = (o.gender || 'm') === 'f';
    const hs = FRONT[o.hairStyle] ? o.hairStyle : female ? 'bob' : 'short';
    const skin = o.skin || '#FFE3CC', hair = o.hair || '#3A2E2A', c = o.jacket || '#026F3C';
    const ini = String(o.initials || 'K').slice(0, 1).replace(/[^A-Za-z0-9]/g, '');
    const g = o.gear || {}; // 레벨 소품: hband(헤어밴드) · shoes(운동화) · watch(스마트워치) · medal(메달)
    const half = (i) => '<g' + (i ? ' transform="translate(200) scale(-1 1)"' : '') + '>' +
      (hs === 'pony' ? '<circle cx="36" cy="40" r="24" stroke="none" fill="' + hair + '"/>' : '') +
      '<path d="M100 170H72L74 207H95L100 188" fill="#535582"/>' +
      '<rect x="66" y="199" width="31" height="17" rx="8" fill="' + (g.shoes ? '#FFC93C' : '#fff') + '"/>' +
      (g.shoes ? '<path d="M67 211h28M77 203h6" stroke="#fff"/>' : '') +
      '<circle cx="55" cy="173" r="10"/><rect x="46" y="121" width="30" height="49" rx="15" fill="#fff8dd" transform="rotate(10 61 145)"/>' +
      '<path d="M46 161l20 4" stroke="' + c + '" stroke-width="6"/>' +
      '<circle cx="34" cy="82" r="12"/></g>';
    return '<svg viewBox="0 0 200 230" width="' + size + '" height="' + Math.round(size * 1.15) + '" role="img" aria-label="학교 과잠을 입은 캐릭터" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="' + skin + '">' +
      '<ellipse cx="100" cy="216" rx="60" ry="8" stroke="none" fill="' + INK + '" fill-opacity=".1"/>' +
      (BACK[hs] ? '<path stroke="none" fill="' + hair + '" d="' + BACK[hs] + '"/>' : '') + half(0) + half(1) +
      (g.watch ? '<rect x="135" y="154" width="20" height="14" rx="5" fill="#2EC4A0"/>' : '') +
      '<rect x="65" y="112" width="70" height="70" rx="16" fill="' + c + '"/>' +
      '<path d="M69 173H131M100 128V178M85 122L100 136L115 122" stroke="#fff" fill="none"/>' +
      '<text x="' + (g.medal ? 121 : 116) + '" y="158" text-anchor="middle" font-family="Jua, sans-serif" font-size="21" fill="#fff" stroke="none">' + ini + '</text>' +
      (g.medal ? '<path d="M80 120L100 154L120 120" stroke="#FF6F59" stroke-width="7" fill="none"/><circle cx="100" cy="157" r="12" fill="#FFC93C"/>' : '') +
      '<rect x="34" y="22" width="132" height="106" rx="51"/>' +
      (g.hband ? '<path d="M37 66Q36 24 100 24Q164 24 163 66Q100 48 37 66Z" stroke="none" fill="' + hair + '"/>' : '') + // 헤어밴드 위로 이마가 보이지 않게
      '<path d="' + FRONT[hs] + '"' + (female ? ' stroke="none"' : '') + ' fill="' + hair + '"/>' +
      (g.hband ? '<path d="M34 58Q100 41 166 58V71Q100 56 34 71Z" fill="' + c + '"/>' : '') +
      [70, 130].map((x) => '<g transform="translate(' + x + ' 85)">' + (o.blush !== false ? '<ellipse cy="14" rx="11" ry="5" fill="#f88" stroke="none"/>' : '') + (EYES[o.eyes] || EYES.round) + '</g>').join('') +
      (MOUTHS[o.mouth] || MOUTHS.smile) + '</svg>';
  }

  window.Avatar = { svg: svg, style: 'classroom-2d' };
})();
