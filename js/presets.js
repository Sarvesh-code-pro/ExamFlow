/**
 * ExamFlow Presets, Category Metadata & Sample Demo Data
 * All preset exam dates are clearly labeled as editable Sample / Demo schedules.
 */
(function (global) {
  'use strict';

  const SUBJECT_COLORS = [
    { name: 'Indigo', hex: '#6366f1' },
    { name: 'Violet', hex: '#8b5cf6' },
    { name: 'Blue', hex: '#3b82f6' },
    { name: 'Cyan', hex: '#06b6d4' },
    { name: 'Emerald', hex: '#10b981' },
    { name: 'Amber', hex: '#f59e0b' },
    { name: 'Rose', hex: '#f43f5e' },
    { name: 'Pink', hex: '#ec4899' }
  ];

  const EVENT_CATEGORIES = {
    board_exam: {
      id: 'board_exam',
      label: 'Board Examination',
      shortLabel: 'Board Exam',
      color: '#8b5cf6',
      bg: 'rgba(139, 92, 246, 0.16)',
      border: 'rgba(139, 92, 246, 0.35)'
    },
    pre_board: {
      id: 'pre_board',
      label: 'Pre-Board Examination',
      shortLabel: 'Pre-Board',
      color: '#3b82f6',
      bg: 'rgba(59, 130, 246, 0.16)',
      border: 'rgba(59, 130, 246, 0.35)'
    },
    practical: {
      id: 'practical',
      label: 'Practical Examination',
      shortLabel: 'Practical',
      color: '#06b6d4',
      bg: 'rgba(6, 182, 212, 0.16)',
      border: 'rgba(6, 182, 212, 0.35)'
    },
    admit_card: {
      id: 'admit_card',
      label: 'Admit Card Release',
      shortLabel: 'Admit Card',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.16)',
      border: 'rgba(245, 158, 11, 0.35)'
    },
    result: {
      id: 'result',
      label: 'Result Declaration',
      shortLabel: 'Result',
      color: '#10b981',
      bg: 'rgba(16, 185, 129, 0.16)',
      border: 'rgba(16, 185, 129, 0.35)'
    },
    custom: {
      id: 'custom',
      label: 'Custom Event',
      shortLabel: 'Custom',
      color: '#ec4899',
      bg: 'rgba(236, 72, 153, 0.16)',
      border: 'rgba(236, 72, 153, 0.35)'
    }
  };

  /**
   * Board Timetable Presets (Sample / Demo dates relative to today so they stay testable & editable)
   */
  function getBoardPresets() {
    const { Utils } = global.ExamFlow;
    const today = Utils.getTodayStr();

    return [
      {
        id: 'cbse_12_science',
        name: 'CBSE Class 12 — Science (Sample / Demo)',
        board: 'CBSE',
        classLevel: 'Class 12',
        description: 'Sample editable board timetable for Physics, Chemistry, Mathematics, Computer Science & English Core.',
        exams: [
          { subjectName: 'English Core', color: '#06b6d4', date: Utils.addDays(today, 22), time: '10:30', details: 'Sample Schedule — Code 301 • 3 Hours • Morning Shift' },
          { subjectName: 'Physics', color: '#6366f1', date: Utils.addDays(today, 26), time: '10:30', details: 'Sample Schedule — Code 042 • 70 Marks Theory' },
          { subjectName: 'Chemistry', color: '#8b5cf6', date: Utils.addDays(today, 28), time: '10:30', details: 'Sample Schedule — Code 043 • 70 Marks Theory (Close gap alert demo)' },
          { subjectName: 'Mathematics', color: '#3b82f6', date: Utils.addDays(today, 35), time: '10:30', details: 'Sample Schedule — Code 041 • 80 Marks Theory' },
          { subjectName: 'Computer Science', color: '#10b981', date: Utils.addDays(today, 42), time: '10:30', details: 'Sample Schedule — Code 083 • 70 Marks Theory' }
        ]
      },
      {
        id: 'cbse_12_commerce',
        name: 'CBSE Class 12 — Commerce (Sample / Demo)',
        board: 'CBSE',
        classLevel: 'Class 12',
        description: 'Sample editable board timetable for Accountancy, Business Studies, Economics, Applied Math & English.',
        exams: [
          { subjectName: 'English Core', color: '#06b6d4', date: Utils.addDays(today, 20), time: '10:30', details: 'Sample Schedule — Code 301 • 80 Marks' },
          { subjectName: 'Economics', color: '#3b82f6', date: Utils.addDays(today, 25), time: '10:30', details: 'Sample Schedule — Code 030 • Macro & Indian Eco' },
          { subjectName: 'Business Studies', color: '#8b5cf6', date: Utils.addDays(today, 29), time: '10:30', details: 'Sample Schedule — Code 054 • 80 Marks' },
          { subjectName: 'Accountancy', color: '#6366f1', date: Utils.addDays(today, 34), time: '10:30', details: 'Sample Schedule — Code 055 • 80 Marks' },
          { subjectName: 'Applied Mathematics', color: '#10b981', date: Utils.addDays(today, 40), time: '10:30', details: 'Sample Schedule — Code 241 • 80 Marks' }
        ]
      },
      {
        id: 'cbse_10',
        name: 'CBSE Class 10 — All Subjects (Sample / Demo)',
        board: 'CBSE',
        classLevel: 'Class 10',
        description: 'Sample editable board timetable for Mathematics, Science, Social Science, English & Hindi/IT.',
        exams: [
          { subjectName: 'English Lang & Lit', color: '#06b6d4', date: Utils.addDays(today, 18), time: '10:30', details: 'Sample Schedule — Code 184 • 80 Marks' },
          { subjectName: 'Science', color: '#6366f1', date: Utils.addDays(today, 23), time: '10:30', details: 'Sample Schedule — Code 086 • Physics, Chem, Bio' },
          { subjectName: 'Social Science', color: '#f59e0b', date: Utils.addDays(today, 27), time: '10:30', details: 'Sample Schedule — Code 087 • History, Geo, Civics, Eco' },
          { subjectName: 'Mathematics Standard', color: '#3b82f6', date: Utils.addDays(today, 33), time: '10:30', details: 'Sample Schedule — Code 041 • 80 Marks' },
          { subjectName: 'Information Technology', color: '#10b981', date: Utils.addDays(today, 38), time: '10:30', details: 'Sample Schedule — Code 402 • 50 Marks Theory' }
        ]
      }
    ];
  }

  /**
   * Generates a realistic, cohesive demo dataset for immediate exploration.
   */
  function createDemoData(profileOverrides = {}) {
    const { Utils } = global.ExamFlow;
    const today = Utils.getTodayStr();

    const subjects = [
      { id: 'sub_phy', name: 'Physics', color: '#6366f1', code: '042' },
      { id: 'sub_chem', name: 'Chemistry', color: '#8b5cf6', code: '043' },
      { id: 'sub_math', name: 'Mathematics', color: '#3b82f6', code: '041' },
      { id: 'sub_cs', name: 'Computer Science', color: '#10b981', code: '083' },
      { id: 'sub_eng', name: 'English Core', color: '#06b6d4', code: '301' }
    ];

    const chapters = [
      // Physics (2/6 done = 33%, 1 overdue -> triggers warnings & high planner priority)
      { id: 'ch_p1', subjectId: 'sub_phy', title: 'Electrostatics & Capacitance', targetDate: Utils.addDays(today, -6), estimatedMinutes: 90, completed: true, completedAt: Utils.addDays(today, -7), notes: 'Focus on Gauss Law derivations' },
      { id: 'ch_p2', subjectId: 'sub_phy', title: 'Current Electricity & Kirchhoff Rules', targetDate: Utils.addDays(today, -3), estimatedMinutes: 75, completed: true, completedAt: Utils.addDays(today, -4), notes: 'Practice Wheatstone bridge numericals' },
      { id: 'ch_p3', subjectId: 'sub_phy', title: 'Moving Charges & Magnetism', targetDate: Utils.addDays(today, -1), estimatedMinutes: 90, completed: false, completedAt: null, notes: 'Biot-Savart & Ampere circuital law' },
      { id: 'ch_p4', subjectId: 'sub_phy', title: 'Electromagnetic Induction & AC', targetDate: Utils.addDays(today, 2), estimatedMinutes: 105, completed: false, completedAt: null, notes: 'LCR resonance & transformers' },
      { id: 'ch_p5', subjectId: 'sub_phy', title: 'Ray & Wave Optics', targetDate: Utils.addDays(today, 6), estimatedMinutes: 120, completed: false, completedAt: null, notes: 'YDSE fringes & lens maker formula' },
      { id: 'ch_p6', subjectId: 'sub_phy', title: 'Dual Nature, Atoms & Semiconductors', targetDate: Utils.addDays(today, 11), estimatedMinutes: 90, completed: false, completedAt: null, notes: 'p-n junction & rectifier diagrams' },

      // Chemistry (2/5 done = 40%, 1 due today)
      { id: 'ch_c1', subjectId: 'sub_chem', title: 'Solutions & Colligative Properties', targetDate: Utils.addDays(today, -5), estimatedMinutes: 60, completed: true, completedAt: Utils.addDays(today, -5), notes: 'Raoult law & van\'t Hoff factor' },
      { id: 'ch_c2', subjectId: 'sub_chem', title: 'Electrochemistry & Nernst Equation', targetDate: Utils.addDays(today, -2), estimatedMinutes: 75, completed: true, completedAt: Utils.addDays(today, -2), notes: 'Kohlrausch law numericals' },
      { id: 'ch_c3', subjectId: 'sub_chem', title: 'Chemical Kinetics', targetDate: Utils.addDays(today, 0), estimatedMinutes: 60, completed: false, completedAt: null, notes: 'First order half-life & Arrhenius eq' },
      { id: 'ch_c4', subjectId: 'sub_chem', title: 'Aldehydes, Ketones & Carboxylic Acids', targetDate: Utils.addDays(today, 5), estimatedMinutes: 105, completed: false, completedAt: null, notes: 'Named reactions: Aldol, Cannizzaro' },
      { id: 'ch_c5', subjectId: 'sub_chem', title: 'Coordination Compounds & d-f Block', targetDate: Utils.addDays(today, 9), estimatedMinutes: 90, completed: false, completedAt: null, notes: 'IUPAC naming & CFT splitting' },

      // Mathematics (4/5 done = 80% -> On Track)
      { id: 'ch_m1', subjectId: 'sub_math', title: 'Matrices & Determinants', targetDate: Utils.addDays(today, -10), estimatedMinutes: 60, completed: true, completedAt: Utils.addDays(today, -10), notes: 'Matrix inversion method' },
      { id: 'ch_m2', subjectId: 'sub_math', title: 'Continuity & Differentiability', targetDate: Utils.addDays(today, -6), estimatedMinutes: 90, completed: true, completedAt: Utils.addDays(today, -6), notes: 'Parametric & second-order derivatives' },
      { id: 'ch_m3', subjectId: 'sub_math', title: 'Integrals & Definite Properties', targetDate: Utils.addDays(today, -3), estimatedMinutes: 120, completed: true, completedAt: Utils.addDays(today, -2), notes: 'By parts & King property' },
      { id: 'ch_m4', subjectId: 'sub_math', title: 'Differential Equations & Vectors', targetDate: Utils.addDays(today, -1), estimatedMinutes: 90, completed: true, completedAt: Utils.addDays(today, -1), notes: 'Linear DE integrating factor' },
      { id: 'ch_m5', subjectId: 'sub_math', title: '3D Geometry & Probability', targetDate: Utils.addDays(today, 4), estimatedMinutes: 90, completed: false, completedAt: null, notes: 'Shortest distance & Bayes theorem' },

      // Computer Science (3/4 done = 75%)
      { id: 'ch_cs1', subjectId: 'sub_cs', title: 'Python Revision, Functions & File Handling', targetDate: Utils.addDays(today, -8), estimatedMinutes: 60, completed: true, completedAt: Utils.addDays(today, -8), notes: 'CSV & binary pickle files' },
      { id: 'ch_cs2', subjectId: 'sub_cs', title: 'Data Structures: Stacks', targetDate: Utils.addDays(today, -4), estimatedMinutes: 45, completed: true, completedAt: Utils.addDays(today, -4), notes: 'Push/pop implementation' },
      { id: 'ch_cs3', subjectId: 'sub_cs', title: 'Computer Networks & Protocols', targetDate: Utils.addDays(today, -1), estimatedMinutes: 60, completed: true, completedAt: Utils.addDays(today, -1), notes: 'Topologies, TCP/IP, HTTP' },
      { id: 'ch_cs4', subjectId: 'sub_cs', title: 'Database Management & SQL Joins', targetDate: Utils.addDays(today, 3), estimatedMinutes: 75, completed: false, completedAt: null, notes: 'GROUP BY, HAVING & Python-MySQL' },

      // English Core (1/4 done = 25%, exam nearest -> triggers low completion + approaching exam!)
      { id: 'ch_e1', subjectId: 'sub_eng', title: 'Reading Comprehension & Unseen Passages', targetDate: Utils.addDays(today, -4), estimatedMinutes: 45, completed: true, completedAt: Utils.addDays(today, -4), notes: 'Practice inference MCQs' },
      { id: 'ch_e2', subjectId: 'sub_eng', title: 'Creative Writing: Notice, Invitations & Letters', targetDate: Utils.addDays(today, -1), estimatedMinutes: 60, completed: false, completedAt: null, notes: 'Format accuracy & word limits' },
      { id: 'ch_e3', subjectId: 'sub_eng', title: 'Flamingo Prose & Poetry Revision', targetDate: Utils.addDays(today, 1), estimatedMinutes: 75, completed: false, completedAt: null, notes: 'Key themes & poetic devices' },
      { id: 'ch_e4', subjectId: 'sub_eng', title: 'Vistas Supplementary Reader', targetDate: Utils.addDays(today, 5), estimatedMinutes: 60, completed: false, completedAt: null, notes: 'Character sketches & value points' }
    ];

    const exams = [
      // Past exam to showcase past exam handling
      {
        id: 'ex_past_pre',
        subjectId: 'sub_math',
        date: Utils.addDays(today, -5),
        time: '09:30',
        details: 'Pre-Board I Assessment (Sample Past Exam)'
      },
      // Upcoming nearest exam
      {
        id: 'ex_eng',
        subjectId: 'sub_eng',
        date: Utils.addDays(today, 12),
        time: '10:30',
        details: 'Sample Board Schedule • Paper Code 301 • 3 Hours'
      },
      // Closely scheduled pair (Physics & Chemistry 2 days apart -> triggers close exam warning)
      {
        id: 'ex_phy',
        subjectId: 'sub_phy',
        date: Utils.addDays(today, 19),
        time: '10:30',
        details: 'Sample Board Schedule • Paper Code 042 • 70 Marks'
      },
      {
        id: 'ex_chem',
        subjectId: 'sub_chem',
        date: Utils.addDays(today, 21),
        time: '10:30',
        details: 'Sample Board Schedule • Paper Code 043 • 70 Marks'
      },
      {
        id: 'ex_math',
        subjectId: 'sub_math',
        date: Utils.addDays(today, 28),
        time: '10:30',
        details: 'Sample Board Schedule • Paper Code 041 • 80 Marks'
      },
      {
        id: 'ex_cs',
        subjectId: 'sub_cs',
        date: Utils.addDays(today, 34),
        time: '10:30',
        details: 'Sample Board Schedule • Paper Code 083 • 70 Marks'
      }
    ];

    const events = [
      {
        id: 'ev_pre1',
        title: 'Pre-Board II Mathematics Mock',
        category: 'pre_board',
        date: Utils.addDays(today, 5),
        time: '09:00',
        subjectId: 'sub_math',
        notes: 'Full syllabus 80-mark timed simulation at school.'
      },
      {
        id: 'ev_admit',
        title: 'Board Exam Admit Card Release (Sample)',
        category: 'admit_card',
        date: Utils.addDays(today, 7),
        time: '11:00',
        subjectId: '',
        notes: 'Collect signed admit card and verify roll number & exam center.'
      },
      {
        id: 'ev_prac_phy',
        title: 'Physics Practical & Viva Examination',
        category: 'practical',
        date: Utils.addDays(today, 9),
        time: '09:30',
        subjectId: 'sub_phy',
        notes: 'Carry practical file, investigatory project & lab coat.'
      },
      {
        id: 'ev_prac_cs',
        title: 'Computer Science Practical & Project Viva',
        category: 'practical',
        date: Utils.addDays(today, 14),
        time: '10:00',
        subjectId: 'sub_cs',
        notes: 'Python + SQL connectivity viva and project report.'
      },
      {
        id: 'ev_board_start',
        title: 'Board Theory Examinations Begin (Sample)',
        category: 'board_exam',
        date: Utils.addDays(today, 12),
        time: '10:30',
        subjectId: 'sub_eng',
        notes: 'Reach exam center by 9:45 AM with admit card & ID.'
      },
      {
        id: 'ev_result',
        title: 'Expected Board Result Declaration (Sample)',
        category: 'result',
        date: Utils.addDays(today, 75),
        time: '12:00',
        subjectId: '',
        notes: 'Check official board portal with roll number and school code.'
      }
    ];

    const mockTests = [
      { id: 'mk_math1', subjectId: 'sub_math', title: 'Pre-Board I Full Paper', date: Utils.addDays(today, -5), score: 71, maxScore: 80, notes: 'Lost marks in 3D geometry section' },
      { id: 'mk_phy1', subjectId: 'sub_phy', title: 'Sample Paper Set A', date: Utils.addDays(today, -3), score: 54, maxScore: 70, notes: 'Need faster numerical solving' },
      { id: 'mk_cs1', subjectId: 'sub_cs', title: 'Mock Test — Python & SQL', date: Utils.addDays(today, -2), score: 63, maxScore: 70, notes: 'Strong in SQL, review stack edge cases' },
      { id: 'mk_chem1', subjectId: 'sub_chem', title: 'Physical & Electrochemistry Quiz', date: Utils.addDays(today, -1), score: 42, maxScore: 50, notes: 'Revise Nernst equation units' }
    ];

    const studyLogs = [
      { date: Utils.addDays(today, -24), minutes: 120, subjectId: 'sub_phy', label: 'Electrostatics' },
      { date: Utils.addDays(today, -22), minutes: 90, subjectId: 'sub_chem', label: 'Solutions' },
      { date: Utils.addDays(today, -19), minutes: 160, subjectId: 'sub_math', label: 'Matrices & Determinants' },
      { date: Utils.addDays(today, -16), minutes: 140, subjectId: 'sub_cs', label: 'Python Revision' },
      { date: Utils.addDays(today, -14), minutes: 185, subjectId: 'sub_math', label: 'Continuity' },
      { date: Utils.addDays(today, -11), minutes: 110, subjectId: 'sub_eng', label: 'Reading Passages' },
      { date: Utils.addDays(today, -9), minutes: 170, subjectId: 'sub_phy', label: 'Gauss Law problems' },
      { date: Utils.addDays(today, -7), minutes: 135, subjectId: 'sub_chem', label: 'Colligative properties' },
      { date: Utils.addDays(today, -5), minutes: 180, subjectId: 'sub_math', label: 'Calculus & Pre-Board review' },
      { date: Utils.addDays(today, -4), minutes: 150, subjectId: 'sub_cs', label: 'Stacks & File handling' },
      { date: Utils.addDays(today, -3), minutes: 210, subjectId: 'sub_phy', label: 'Current Electricity numericals' },
      { date: Utils.addDays(today, -2), minutes: 165, subjectId: 'sub_chem', label: 'Electrochemistry Nernst practice' },
      { date: Utils.addDays(today, -1), minutes: 195, subjectId: 'sub_math', label: 'Differential Equations' }
    ];

    const flashcards = [
      { id: 'fc_1', subjectId: 'sub_phy', front: "Gauss's Law in Electrostatics", back: 'Φ_E = ∮ E · dA = q_enclosed / ε₀', status: 'confident' },
      { id: 'fc_2', subjectId: 'sub_phy', front: 'Lens Maker’s Formula', back: '1/f = (n - 1) · (1/R₁ - 1/R₂)', status: 'review' },
      { id: 'fc_3', subjectId: 'sub_phy', front: 'LCR Series Resonance Frequency', back: 'f₀ = 1 / (2π √(LC)) and impedance Z = R', status: 'review' },
      { id: 'fc_4', subjectId: 'sub_chem', front: 'Nernst Equation at 298 K', back: 'E_cell = E°_cell - (0.0591 / n) · log₁₀([Products]/[Reactants])', status: 'confident' },
      { id: 'fc_5', subjectId: 'sub_chem', front: 'First-Order Half-Life Formula', back: 't₁/₂ = 0.693 / k (independent of initial concentration)', status: 'review' },
      { id: 'fc_6', subjectId: 'sub_math', front: 'King’s Property of Definite Integrals', back: '∫ₐᵇ f(x) dx = ∫ₐᵇ f(a + b - x) dx', status: 'confident' },
      { id: 'fc_7', subjectId: 'sub_math', front: 'Shortest Distance Between Skew Lines', back: 'd = |(b₁ × b₂) · (a₂ - a₁)| / |b₁ × b₂|', status: 'review' },
      { id: 'fc_8', subjectId: 'sub_cs', front: 'SQL HAVING vs WHERE Clause', back: 'WHERE filters rows before grouping; HAVING filters grouped aggregates after GROUP BY.', status: 'confident' }
    ];

    const examChecklists = {
      ex_eng: { admitCard: true, syllabusRevised: false, mockPapersDone: false, formulaSheet: true, stationeryReady: true }
    };

    return {
      version: 3,
      isDemoData: true,
      profile: {
        name: profileOverrides.name || 'Aarav Sharma',
        classLevel: profileOverrides.classLevel || 'Class 12',
        board: profileOverrides.board || 'CBSE',
        dailyStudyMinutes: profileOverrides.dailyStudyMinutes || 240,
        onboardingComplete: Boolean(profileOverrides.onboardingComplete)
      },
      settings: {
        closeExamThresholdDays: 2,
        lowCompletionThreshold: 40,
        showChaptersOnCalendar: true,
        plannerMode: 'balanced',
        theme: 'aurora'
      },
      subjects,
      chapters,
      exams,
      events,
      mockTests,
      studyLogs,
      flashcards,
      examChecklists,
      dailyPlan: {
        date: today,
        completedTodayIds: [],
        snoozedTodayIds: [],
        extraQuotaMinutes: 0
      }
    };
  }

  function createEmptyData(profileOverrides = {}) {
    const { Utils } = global.ExamFlow;
    return {
      version: 3,
      isDemoData: false,
      profile: {
        name: profileOverrides.name || 'Student',
        classLevel: profileOverrides.classLevel || 'Class 12',
        board: profileOverrides.board || 'CBSE',
        dailyStudyMinutes: profileOverrides.dailyStudyMinutes || 240,
        onboardingComplete: Boolean(profileOverrides.onboardingComplete)
      },
      settings: {
        closeExamThresholdDays: 2,
        lowCompletionThreshold: 40,
        showChaptersOnCalendar: true,
        plannerMode: 'balanced',
        theme: 'aurora'
      },
      subjects: [],
      chapters: [],
      exams: [],
      events: [],
      mockTests: [],
      studyLogs: [],
      flashcards: [],
      examChecklists: {},
      dailyPlan: {
        date: Utils.getTodayStr(),
        completedTodayIds: [],
        snoozedTodayIds: [],
        extraQuotaMinutes: 0
      }
    };
  }

  global.ExamFlow = global.ExamFlow || {};
  global.ExamFlow.Presets = {
    SUBJECT_COLORS,
    EVENT_CATEGORIES,
    getBoardPresets,
    createDemoData,
    createEmptyData
  };
})(window);
