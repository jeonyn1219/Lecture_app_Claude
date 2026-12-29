/* =========================================================
   체성분 해석 기준표 (교수자 검토용)
   - 해설 문장과 판정 기준을 모두 이 파일 한 곳에 모았습니다.
   - 기준을 바꾸려면 이 파일의 숫자와 문장만 고치면 됩니다.
   - kind: 'lit' = 학술 문헌 기준, 'mfr' = 제조사(기종별) 기준, 'edu' = 교육용 참고 기준
   ========================================================= */
window.BODY_CRITERIA = {
  refs: {
    ksso: '대한비만학회. 비만 진료지침 2022 (8판).',
    gallagher: 'Gallagher D, et al. Healthy percentage body fat ranges: an approach for developing guidelines based on body mass index. Am J Clin Nutr 2000;72(3):694-701. doi:10.1093/ajcn/72.3.694',
    kelly: 'Kelly TL, Wilson KE, Heymsfield SB. Dual energy X-ray absorptiometry body composition reference values from NHANES. PLoS One 2009;4(9):e7038. doi:10.1371/journal.pone.0007038',
    awgs: 'Chen LK, et al. Asian Working Group for Sarcopenia: 2019 consensus update. J Am Med Dir Assoc 2020;21(3):300-307. doi:10.1016/j.jamda.2019.12.012',
    who_whr: 'WHO. Waist circumference and waist–hip ratio: report of a WHO expert consultation, Geneva, 8–11 December 2008. Geneva: WHO; 2011.',
    cunningham: 'Cunningham JJ. A reanalysis of the factors influencing basal metabolic rate in normal adults. Am J Clin Nutr 1980;33(11):2372-2374.',
    bosy: 'Bosy-Westphal A, et al. Phase angle from bioelectrical impedance analysis: population reference values by age, sex, and body mass index. JPEN 2006;30(4):309-316.',
    kyle: 'Kyle UG, et al. Bioelectrical impedance analysis—part II: utilization in clinical practice. Clin Nutr 2004;23(6):1430-1453.',
    mfr: '측정 기기 제조사 결과지 기준 (기종마다 표준범위가 다를 수 있음)'
  },

  // 체지방률: Gallagher 2000 (BMI 18.5/25/30에 대응하는 체지방률). 백인·흑인 자료 기반이며 아시아인은 같은 BMI에서 체지방률이 더 높게 나타남.
  pbf: {
    kind: 'lit', ref: 'gallagher',
    f: [[20, 39, 21, 33, 39], [40, 59, 23, 34, 40], [60, 79, 24, 36, 42]],
    m: [[20, 39, 8, 20, 25], [40, 59, 11, 22, 28], [60, 79, 13, 25, 30]]
  },
  // 체지방량지수 FMI = 체지방량(kg) / 키(m)² (Kelly 2009, DXA 기준)
  fmi: { kind: 'lit', ref: 'kelly', f: { normal: [5, 9], excess: 13 }, m: { normal: [3, 6], excess: 9 } },
  // 사지근육량지수 ASMI = (양팔+양다리 근육량) / 키(m)² — AWGS 2019 근감소증 기준(BIA): 남 < 7.0, 여 < 5.7
  asmi: { kind: 'lit', ref: 'awgs', m: 7.0, f: 5.7 },
  // 허리-엉덩이 둘레비(복부지방률): WHO 2008 — 남 ≥ 0.90, 여 ≥ 0.85 대사 합병증 위험 증가
  whr: { kind: 'lit', ref: 'who_whr', m: 0.90, f: 0.85 },
  // 허리둘레: 대한비만학회 — 남 ≥ 90 cm, 여 ≥ 85 cm 복부비만
  waist: { kind: 'lit', ref: 'ksso', m: 90, f: 85 },
  // 내장지방 레벨: 제조사 기준 (대부분 10 이상을 '높음'으로 표시)
  vfl: { kind: 'mfr', ref: 'mfr', high: 10 },
  // 세포외수분비(ECW/TBW): InBody 계열 기준 0.360–0.390 표준, 0.390 이상 높음. 기종에 따라 계산 방식이 다를 수 있음.
  ecw: { kind: 'mfr', ref: 'mfr', lo: 0.36, hi: 0.39, veryHigh: 0.40 },
  // 위상각: 성인 참고 범위(대략). 나이가 들수록, 여성일수록 낮음. 절단값은 연구마다 다름.
  pha: { kind: 'lit', ref: 'bosy', m: [5.5, 8.0], f: [4.8, 7.0] },
  // 부위별 좌우 차이(%): 근거가 제한적인 교육용 참고 기준
  balance: { kind: 'edu', ok: 5, mild: 10 },

  // ③ 맞춤형 해설 문장 (근육 상태 × 지방 상태)
  combos: {
    'muscleOK-fatOK': { t: '근육량과 체지방이 모두 적정 범위입니다.', g: '지금의 운동과 식습관을 유지하면서 근력 운동을 주 2회 이상 이어 가세요.', q: '체중이 같아도 체성분이 다를 수 있는 이유는 무엇일까요?' },
    'muscleOK-fatHigh': { t: '골격근량은 적정 범위에 있지만 체지방률은 기준보다 높은 상태입니다.', g: '체중을 줄일 때 골격근량은 유지하면서 체지방을 줄이는 것을 목표로 해 보세요. 유산소 운동과 근력 운동을 함께 하는 것이 좋습니다.', q: '근육량을 유지하면서 체지방을 줄이는 것이 중요한 이유는 무엇일까요?' },
    'muscleLow-fatOK': { t: '체지방은 적정하지만 근육량이 기준보다 적은 편입니다.', g: '점진적 과부하 원리에 따라 근력 운동을 하고, 충분한 단백질을 섭취해 근육량을 늘려 보세요.', q: '근육량이 적으면 기초대사량에는 어떤 영향이 있을까요?' },
    'muscleLow-fatHigh': { t: '근육량은 적고 체지방은 많은 상태입니다. 체중이 정상이어도 이런 경우가 있습니다.', g: '근력 운동으로 근육량을 늘리는 것을 우선하고, 유산소 운동과 식단 조절로 체지방을 줄여 보세요.', q: '근감소성 비만(sarcopenic obesity)은 왜 건강에 더 불리할까요?' },
    'muscleOK-fatLow': { t: '근육량은 적정하고 체지방이 낮은 편입니다.', g: '체지방이 너무 낮으면 호르몬과 면역 기능에 영향을 줄 수 있으니 충분한 에너지를 섭취하세요.', q: '필수지방(essential fat)은 왜 필요할까요?' },
    'muscleLow-fatLow': { t: '근육량과 체지방이 모두 낮은 편입니다.', g: '에너지와 단백질 섭취를 늘리고 근력 운동으로 근육량을 늘려 보세요.', q: '에너지 섭취가 부족하면 근육 단백질 합성에는 어떤 일이 생길까요?' }
  }
};
