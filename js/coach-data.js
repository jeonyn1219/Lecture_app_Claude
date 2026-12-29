/* =========================================================
   건강 코칭 센터: 기준·근거·문장 (교수자 검토용)
   - 계산 기준, 참고문헌, 목표별 설정, 학습 카드를 이 파일 한 곳에 모았습니다.
   - 기준을 바꾸려면 이 파일의 숫자와 문장만 고치면 됩니다.
   ========================================================= */
window.COACH_DATA = {
  refs: {
    kdri: '보건복지부·한국영양학회. 2025 한국인 영양소 섭취기준. 2025.',
    who_pa: 'Bull FC, et al. World Health Organization 2020 guidelines on physical activity and sedentary behaviour. Br J Sports Med 2020;54(24):1451-1462. doi:10.1136/bjsports-2020-102955',
    who_diet: 'WHO. Healthy diet (fact sheet). World Health Organization.',
    acsm_rt: 'Currier BS, et al. ACSM Position Stand: Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults: An Overview of Reviews. Med Sci Sports Exerc 2026;58(4):851-872. doi:10.1249/MSS.0000000000003897',
    acsm: 'American College of Sports Medicine. ACSM’s Guidelines for Exercise Testing and Prescription, 11th ed. Wolters Kluwer; 2021.',
    ksso: 'Kim KK, et al. 2022 Update of Clinical Practice Guidelines for Obesity by the Korean Society for the Study of Obesity. J Obes Metab Syndr 2023;32(1):1-24. doi:10.7570/jomes23016',
    mifflin: 'Mifflin MD, et al. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr 1990;51(2):241-247. doi:10.1093/ajcn/51.2.241',
    cunningham: 'Cunningham JJ. A reanalysis of the factors influencing basal metabolic rate in normal adults. Am J Clin Nutr 1980;33(11):2372-2374.',
    fao: 'FAO/WHO/UNU. Human energy requirements. FAO Food and Nutrition Technical Report Series 1. Rome; 2004.',
    levine: 'Levine JA. Non-exercise activity thermogenesis (NEAT). Best Pract Res Clin Endocrinol Metab 2002;16(4):679-702.',
    wester: 'Westerterp KR. Diet induced thermogenesis. Nutr Metab (Lond) 2004;1:5. doi:10.1186/1743-7075-1-5',
    compendium: 'Herrmann SD, et al. 2024 Adult Compendium of Physical Activities. J Sport Health Sci 2024;13(1):6-12. doi:10.1016/j.jshs.2023.10.010',
    watch: 'Shcherbina A, et al. Accuracy in wrist-worn, sensor-based measurements of heart rate and energy expenditure in a diverse cohort. J Pers Med 2017;7(2):3. doi:10.3390/jpm7020003',
    cadence: 'Tudor-Locke C, et al. Walking cadence (steps/min) and intensity in 21–40 year olds: CADENCE-adults. Int J Behav Nutr Phys Act 2019;16:8. doi:10.1186/s12966-019-0769-6',
    steps: 'Tudor-Locke C, et al. How many steps/day are enough? for adults. Int J Behav Nutr Phys Act 2011;8:79. doi:10.1186/1479-5868-8-79',
    issn: 'Jäger R, et al. International Society of Sports Nutrition Position Stand: protein and exercise. J Int Soc Sports Nutr 2017;14:20. doi:10.1186/s12970-017-0177-8',
    morton: 'Morton RW, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med 2018;52(6):376-384. doi:10.1136/bjsports-2017-097608',
    slater: 'Slater GJ, et al. Is an energy surplus required to maximize skeletal muscle hypertrophy associated with resistance training. Front Nutr 2019;6:131. doi:10.3389/fnut.2019.00131',
    donnelly: 'Donnelly JE, et al. ACSM Position Stand: Appropriate physical activity intervention strategies for weight loss and prevention of weight regain for adults. Med Sci Sports Exerc 2009;41(2):459-471. doi:10.1249/MSS.0b013e3181949333',
    nap: 'Thomas DT, Erdman KA, Burke LM. ACSM Joint Position Statement: Nutrition and Athletic Performance. Med Sci Sports Exerc 2016;48(3):543-568. doi:10.1249/MSS.0000000000000852',
    reds: 'Mountjoy M, et al. 2023 International Olympic Committee’s (IOC) consensus statement on Relative Energy Deficiency in Sport (REDs). Br J Sports Med 2023;57(17):1073-1097. doi:10.1136/bjsports-2023-106994',
    tanaka: 'Tanaka H, Monahan KD, Seals DR. Age-predicted maximal heart rate revisited. J Am Coll Cardiol 2001;37(1):153-156. doi:10.1016/S0735-1097(00)01054-8',
    mfds: '식품의약품안전처. 전국통합식품영양성분정보(음식) 표준데이터. 공공데이터포털(data.go.kr/data/15100070).'
  },

  // 2025 한국인 영양소 섭취기준: [나이 끝, 단백질 권장(g), 식이섬유 충분(g), 나트륨 만성질환위험감소(mg), 액체 수분 충분(mL), 포화지방 상한(%)]
  kdri: {
    m: [[18, 65, 25, 2300, 1200, 8], [29, 65, 30, 2300, 1200, 7], [49, 65, 30, 2300, 1200, 7], [64, 60, 30, 2300, 1000, 7], [74, 60, 30, 1900, 1000, 7], [120, 60, 30, 1800, 1100, 7]],
    f: [[18, 55, 20, 2300, 900, 8], [29, 55, 20, 2300, 1000, 7], [49, 50, 20, 2300, 1000, 7], [64, 50, 25, 2300, 1000, 7], [74, 50, 25, 1900, 900, 7], [120, 50, 25, 1800, 1000, 7]]
  },
  // 에너지 적정 비율(%) - 2025 한국인 영양소 섭취기준, 총당류는 총에너지의 20% 이내
  amdr: { c: [50, 65], p: [10, 20], f: [15, 30], sg: 20 },

  // 일상생활 활동 수준 (운동은 빼고 판단). pal = 걸음 수가 없을 때 쓰는 하루 활동계수, rest = 걸음 수가 있을 때 '걷기 외 움직임'을 기초대사량의 몇 배로 볼지
  // pal은 FAO/WHO/UNU 2004의 좌식·가벼운 활동 범위(1.40–1.69)를 바탕으로 나눈 교육용 구간, rest는 교육용 가정값
  levels: [
    { id: 's', name: '거의 앉아서', desc: '수업·공부·컴퓨터가 대부분', pal: 1.4, rest: 0.20 },
    { id: 'l', name: '가볍게 움직임', desc: '통학·이동이 많고 자주 서 있음', pal: 1.5, rest: 0.26 },
    { id: 'm', name: '많이 움직임', desc: '서서 일하는 아르바이트 등', pal: 1.6, rest: 0.34 },
    { id: 'h', name: '몸을 쓰는 일', desc: '짐 나르기·육체 작업', pal: 1.75, rest: 0.46 }
  ],

  // 목표별 설정: e = 에너지 배수, prot = 단백질(g/kg), aer = 주간 유산소 목표(중강도 환산 분), str = 주간 근력운동 일수
  goals: [
    { id: 'loss', name: '체중 감량', icon: '📉', e: 0.85, prot: 1.4, aer: 200, str: 2, focus: '천천히 줄이면서 근육을 지키기' },
    { id: 'keep', name: '체중 유지', icon: '⚖️', e: 1, prot: 1.0, aer: 150, str: 2, focus: '먹는 양과 쓰는 양의 균형' },
    { id: 'gain', name: '체중 증가', icon: '📈', e: 1.1, prot: 1.4, aer: 150, str: 2, focus: '충분히 먹고 근력운동으로 늘리기' },
    { id: 'fat', name: '체지방 감소', icon: '🔥', e: 0.85, prot: 1.6, aer: 200, str: 2, focus: '골격근은 지키고 체지방 줄이기' },
    { id: 'mus', name: '골격근량 증가', icon: '💪', e: 1.1, prot: 1.6, aer: 150, str: 3, focus: '근력운동과 단백질, 충분한 에너지' },
    { id: 'recomp', name: '체지방 감소 + 근육 증가', icon: '🔄', e: 0.95, prot: 1.6, aer: 150, str: 3, focus: '근력운동을 중심으로 꾸준히' },
    { id: 'fit', name: '체력 향상', icon: '🏃', e: 1, prot: 1.4, aer: 150, str: 2, focus: '강도와 시간을 조금씩 올리기' },
    { id: 'health', name: '건강 유지·생활습관 개선', icon: '🌱', e: 1, prot: 1.0, aer: 150, str: 2, focus: '움직이고, 골고루 먹고, 쉬기' }
  ],
  MAX_DEFICIT: 500,   // 하루 최대 감량 폭(kcal) - 교육용 안전 상한
  MAX_SURPLUS: 300,   // 하루 최대 증량 폭(kcal)

  // 근력운동 동작 (장소별)
  moves: {
    gym: [['레그프레스', '하체'], ['랫풀다운', '등'], ['체스트프레스', '가슴'], ['시티드로우', '등'], ['숄더프레스', '어깨'], ['레그컬', '하체 뒤쪽'], ['플랭크 20–40초', '몸통']],
    home: [['스쿼트', '하체'], ['무릎 대고 팔굽혀펴기', '가슴·팔'], ['런지', '하체'], ['밴드(수건) 로우', '등'], ['힙 브리지', '엉덩이'], ['파이크 푸시업', '어깨'], ['플랭크 20–40초', '몸통']]
  },

  // 짧은 학습 카드: [제목, 내용, 근거]
  lessons: [
    ['하루에 쓰는 에너지는 어디로 갈까?', '총에너지 소비량은 기초대사량, 일상 활동(NEAT), 운동(EAT), 식이성 열발생(TEF)의 합이에요. 대부분의 사람에게 가장 큰 몫은 기초대사량이고, 사람마다 차이가 가장 큰 부분은 활동량이에요.', ['fao', 'levine']],
    ['NEAT: 운동이 아닌 움직임의 힘', '계단 오르기, 서서 통화하기, 걸어서 이동하기처럼 운동이 아닌 움직임이 쓰는 에너지를 NEAT라고 해요. 직업과 생활 방식에 따라 크게 달라져요.', ['levine']],
    ['단백질은 소화할 때 에너지를 더 써요', '먹은 음식을 소화·흡수·저장할 때도 에너지가 들어요. 단백질은 먹은 에너지의 약 20–30%, 탄수화물은 5–10%, 지방은 0–3%를 이 과정에 써요. 섞어 먹는 보통 식사에서는 약 10%예요.', ['wester']],
    ['1 MET은 무엇일까?', '1 MET은 조용히 앉아 있을 때의 산소섭취량으로 3.5 mL/kg/분이에요. 5 METs 운동은 쉴 때보다 산소를 5배 쓴다는 뜻이에요. 이 앱은 쉬는 몫을 뺀 (MET − 1)로 운동이 더 쓴 에너지를 계산해요.', ['compendium']],
    ['하루 체중이 1 kg 바뀌면 지방일까?', '하루 이틀 사이의 체중 변화는 대부분 수분, 글리코겐, 음식물의 무게예요. 같은 조건에서 재고, 몇 주의 흐름으로 봐야 해요.', []],
    ['근력운동, 실패할 때까지 해야 할까?', '2026년 ACSM 입장문은 건강한 성인이 근력을 기르거나 근육을 키울 때 매번 못 들 때까지 할 필요는 없다고 정리했어요. 주요 근육을 주 2회 이상, 꾸준히 하는 것이 더 중요해요.', ['acsm_rt']],
    ['단백질은 많이 먹을수록 좋을까?', '근력운동을 하는 성인의 메타분석에서 하루 약 1.6 g/kg을 넘으면 제지방량이 더 늘어나는 효과가 뚜렷하지 않았어요. 한 번에 몰아 먹기보다 끼니마다 나누는 것이 좋아요.', ['morton', 'issn']],
    ['적게 먹는 것이 늘 좋을까?', '운동량에 비해 너무 적게 먹는 상태가 오래가면 호르몬, 뼈, 면역, 경기력에 나쁜 영향을 줄 수 있어요. 이를 상대적 에너지 결핍(REDs)이라고 해요.', ['reds']],
    ['심박수로 강도를 정하는 법', '여유심박수(HRR)는 최대심박수에서 안정 시 심박수를 뺀 값이에요. 중강도는 HRR의 40–59%, 고강도는 60–89%예요. 숨은 차지만 대화는 되는 정도가 중강도예요.', ['acsm', 'tanaka']],
    ['스마트워치 칼로리, 얼마나 믿을까?', '손목 기기 7종을 비교한 연구에서 심박수는 비교적 정확했지만 에너지 소비량은 어느 기기도 오차가 작지 않았어요. 하루 숫자보다 같은 기기로 본 변화를 참고하세요.', ['watch']],
    ['걸음 속도도 중요해요', '21–40세 성인은 분당 약 100보로 걸으면 중강도, 약 130보면 고강도에 해당했어요. 30분을 빠르게 걸으면 약 3,000보예요.', ['cadence']],
    ['점진적 과부하란?', '몸은 익숙한 자극에는 더 변하지 않아요. 시간, 횟수, 무게를 조금씩 올리되 한 번에 한 가지만 바꾸고, 통증이 있으면 쉬어요.', ['acsm']]
  ]
};
