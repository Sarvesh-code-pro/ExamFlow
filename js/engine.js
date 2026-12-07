/**
 * ExamFlow Rule-Based Calculation & Study Planner Engine
 * Handles subject metrics, readiness scores, smart warnings, exam sorting, and Today's Smart Study Planner.
 */
(function (global) {
  'use strict';

  const Engine = {
    getSubjectMap(state) {
      const map = new Map();
      state.subjects.forEach((s) => map.set(s.id, s));
      return map;
    },

    getSortedExams(state, now = new Date()) {
      const { Utils } = global.ExamFlow;
      const subjectMap = this.getSubjectMap(state);
      const todayStr = Utils.getTodayStr(now);

      return state.exams
        .map((exam) => {
          const subject = subjectMap.get(exam.subjectId) || {
            id: exam.subjectId,
            name: 'Unknown Subject',
            color: '#64748b',
            code: ''
          };
          const dateTime = Utils.parseLocalDateTime(exam.date, exam.time || '09:00');
          const countdown = Utils.getCountdown(dateTime, now);
          const daysDiff = Utils.diffCalendarDays(todayStr, exam.date);

          return {
            ...exam,
            subject,
            dateTime,
            countdown,
            isPast: countdown.isPast,
            daysDiff
          };
        })
        .sort((a, b) => {
          const ta = a.dateTime ? a.dateTime.getTime() : 0;
          const tb = b.dateTime ? b.dateTime.getTime() : 0;
          return ta - tb;
        });
    },

    getSortedEvents(state, now = new Date()) {
      const { Utils, Presets } = global.ExamFlow;
      const subjectMap = this.getSubjectMap(state);
      const todayStr = Utils.getTodayStr(now);

      return state.events
        .map((ev) => {
          const cat = Presets.EVENT_CATEGORIES[ev.category] || Presets.EVENT_CATEGORIES.custom;
          const subject = ev.subjectId ? subjectMap.get(ev.subjectId) || null : null;
          const dateTime = Utils.parseLocalDateTime(ev.date, ev.time || '23:59');
          const countdown = Utils.getCountdown(dateTime, now);
          const daysDiff = Utils.diffCalendarDays(todayStr, ev.date);
          const isPast = daysDiff < 0 || (daysDiff === 0 && Boolean(ev.time) && countdown.isPast);

          return {
            ...ev,
            categoryMeta: cat,
            subject,
            dateTime,
            countdown,
            daysDiff,
            isPast
          };
        })
        .sort((a, b) => {
          const ta = a.dateTime ? a.dateTime.getTime() : 0;
          const tb = b.dateTime ? b.dateTime.getTime() : 0;
          return ta - tb;
        });
    },

    /**
     * Unified upcoming timeline combining Upcoming Exams + Upcoming Important Events
     */
    getUpcomingTimeline(state, now = new Date()) {
      const { Presets } = global.ExamFlow;
      const exams = this.getSortedExams(state, now)
        .filter((e) => !e.isPast)
        .map((e) => ({
          uid: `exam_${e.id}`,
          sourceType: 'exam',
          sourceId: e.id,
          title: `${e.subject.name} Examination`,
          date: e.date,
          time: e.time,
          dateTime: e.dateTime,
          daysDiff: e.daysDiff,
          countdown: e.countdown,
          categoryMeta: Presets.EVENT_CATEGORIES.board_exam,
          subject: e.subject,
          notes: e.details || ''
        }));

      const events = this.getSortedEvents(state, now)
        .filter((ev) => !ev.isPast)
        .map((ev) => ({
          uid: `event_${ev.id}`,
          sourceType: 'event',
          sourceId: ev.id,
          title: ev.title,
          date: ev.date,
          time: ev.time,
          dateTime: ev.dateTime,
          daysDiff: ev.daysDiff,
          countdown: ev.countdown,
          categoryMeta: ev.categoryMeta,
          subject: ev.subject,
          notes: ev.notes || ''
        }));

      return [...exams, ...events].sort((a, b) => {
        const ta = a.dateTime ? a.dateTime.getTime() : 0;
        const tb = b.dateTime ? b.dateTime.getTime() : 0;
        return ta - tb;
      });
    },

    /**
     * Computes per-subject metrics + transparent rule-based Readiness Score (0-100)
     */
    getSubjectMetrics(state, now = new Date()) {
      const { Utils } = global.ExamFlow;
      const todayStr = Utils.getTodayStr(now);
      const upcomingExams = this.getSortedExams(state, now).filter((e) => !e.isPast);

      // Count how many subjects still have pending chapters to estimate fair daily time share
      const subjectsWithPending = state.subjects.filter((s) =>
        state.chapters.some((c) => c.subjectId === s.id && !c.completed)
      ).length;

      return state.subjects.map((subject) => {
        const chapters = state.chapters.filter((c) => c.subjectId === subject.id);
        const totalChapters = chapters.length;
        const completedChapters = chapters.filter((c) => c.completed).length;
        const pendingList = chapters.filter((c) => !c.completed);
        const pendingChapters = pendingList.length;

        const overdueChaptersList = pendingList.filter(
          (c) => c.targetDate && Utils.diffCalendarDays(todayStr, c.targetDate) < 0
        );
        const overdueChapters = overdueChaptersList.length;

        const completionExact = totalChapters === 0 ? 0 : (completedChapters / totalChapters) * 100;
        const completionPercent = Math.round(completionExact);

        const totalMinutes = chapters.reduce((sum, c) => sum + (Number(c.estimatedMinutes) || 0), 0);
        const pendingMinutes = pendingList.reduce((sum, c) => sum + (Number(c.estimatedMinutes) || 0), 0);

        const nearestExam = upcomingExams.find((e) => e.subjectId === subject.id) || null;
        const daysToExam = nearestExam ? Math.max(0, nearestExam.daysDiff) : null;

        // Rule-based Readiness Score (0 - 100)
        // 55 pts: Syllabus Completion | 25 pts: Deadline Adherence | 20 pts: Exam Pacing
        let syllabusPts = 0;
        let deadlinePts = 0;
        let pacingPts = 0;
        let readinessScore = 0;
        let pacingNote = '';

        if (totalChapters === 0) {
          readinessScore = 0;
          pacingNote = 'No chapters added yet';
        } else if (completedChapters === totalChapters) {
          syllabusPts = 55;
          deadlinePts = 25;
          pacingPts = 20;
          readinessScore = 100;
          pacingNote = 'All chapters completed';
        } else {
          syllabusPts = (completedChapters / totalChapters) * 55;
          const onTimeCount = totalChapters - overdueChapters;
          deadlinePts = (onTimeCount / totalChapters) * 25;

          const dailyHours = Math.max(1, (Number(state.profile.dailyStudyMinutes) || 240) / 60);
          const shareHours = Math.max(0.75, dailyHours / Math.max(1, subjectsWithPending));

          if (nearestExam) {
            if (daysToExam === 0) {
              pacingPts = 0;
              pacingNote = 'Exam is today with pending chapters';
            } else {
              const reqHoursPerDay = (pendingMinutes / 60) / daysToExam;
              const paceRatio = reqHoursPerDay / shareHours;
              if (paceRatio <= 1) {
                pacingPts = 20;
                pacingNote = `Comfortable pace (~${reqHoursPerDay.toFixed(1)}h/day needed)`;
              } else {
                pacingPts = Math.max(0, 20 * Math.max(0, 1 - (paceRatio - 1) * 0.5));
                pacingNote = `Tight pace (~${reqHoursPerDay.toFixed(1)}h/day needed)`;
              }
            }
          } else {
            pacingPts = 10 + (completedChapters / totalChapters) * 10;
            pacingNote = 'No upcoming exam scheduled';
          }

          readinessScore = Math.min(100, Math.max(0, Math.round(syllabusPts + deadlinePts + pacingPts)));
        }

        let readinessStatus = 'At Risk';
        let readinessClass = 'risk';
        if (readinessScore >= 75) {
          readinessStatus = 'On Track';
          readinessClass = 'ontrack';
        } else if (readinessScore >= 45) {
          readinessStatus = 'Needs Attention';
          readinessClass = 'attention';
        }

        return {
          subject,
          chapters,
          totalChapters,
          completedChapters,
          pendingChapters,
          overdueChapters,
          completionExact,
          completionPercent,
          totalMinutes,
          pendingMinutes,
          nearestExam,
          daysToExam,
          readiness: {
            score: readinessScore,
            status: readinessStatus,
            statusClass: readinessClass,
            pacingNote,
            breakdown: {
              syllabusPts: Math.round(syllabusPts),
              deadlinePts: Math.round(deadlinePts),
              pacingPts: Math.round(pacingPts)
            }
          }
        };
      });
    },

    /**
     * Computes overall dashboard statistics
     */
    getOverallStats(state, now = new Date()) {
      const subjectMetrics = this.getSubjectMetrics(state, now);
      const totalSubjects = state.subjects.length;
      const totalChapters = state.chapters.length;
      const completedChapters = state.chapters.filter((c) => c.completed).length;
      const pendingChapters = totalChapters - completedChapters;
      const overdueChapters = subjectMetrics.reduce((sum, m) => sum + m.overdueChapters, 0);
      const completionPercent = totalChapters === 0 ? 0 : Math.round((completedChapters / totalChapters) * 100);

      const scoredSubjects = subjectMetrics.filter((m) => m.totalChapters > 0);
      const avgReadiness =
        scoredSubjects.length === 0
          ? 0
          : Math.round(scoredSubjects.reduce((sum, m) => sum + m.readiness.score, 0) / scoredSubjects.length);

      let avgStatus = 'At Risk';
      let avgStatusClass = 'risk';
      if (avgReadiness >= 75) {
        avgStatus = 'On Track';
        avgStatusClass = 'ontrack';
      } else if (avgReadiness >= 45) {
        avgStatus = 'Needs Attention';
        avgStatusClass = 'attention';
      }

      return {
        totalSubjects,
        totalChapters,
        completedChapters,
        pendingChapters,
        overdueChapters,
        completionPercent,
        avgReadiness,
        avgStatus,
        avgStatusClass,
        subjectMetrics
      };
    },

    /**
     * Smart Warnings Engine
     */
    getSmartWarnings(state, now = new Date()) {
      const { Utils } = global.ExamFlow;
      const todayStr = Utils.getTodayStr(now);
      const warnings = [];
      const upcomingExams = this.getSortedExams(state, now).filter((e) => !e.isPast);
      const subjectMetrics = this.getSubjectMetrics(state, now);
      const closeThreshold = Number(state.settings.closeExamThresholdDays) || 2;
      const lowThreshold = Number(state.settings.lowCompletionThreshold) || 40;

      // 1. Closely scheduled exams
      for (let i = 0; i < upcomingExams.length - 1; i++) {
        const a = upcomingExams[i];
        const b = upcomingExams[i + 1];
        const gapDays = Utils.diffCalendarDays(a.date, b.date);
        if (gapDays <= closeThreshold) {
          const gapText =
            gapDays === 0 ? 'on the same day' : gapDays === 1 ? 'only 1 day apart' : `only ${gapDays} days apart`;
          warnings.push({
            id: `warn_close_${a.id}_${b.id}`,
            severity: gapDays <= 1 ? 'critical' : 'warning',
            category: 'Close Examinations',
            title: `${a.subject.name} & ${b.subject.name} are ${gapText}`,
            message: `${a.subject.name} (${Utils.formatDate(a.date, { includeWeekday: false })}) and ${b.subject.name} (${Utils.formatDate(b.date, { includeWeekday: false })}) leave minimal revision buffer. Pre-finish ${b.subject.name} chapters early.`,
            actionView: 'exams',
            actionLabel: 'View Schedule'
          });
        }
      }

      // 2. Overdue chapters
      const overdueList = state.chapters.filter(
        (c) => !c.completed && c.targetDate && Utils.diffCalendarDays(todayStr, c.targetDate) < 0
      );
      if (overdueList.length > 0) {
        const subjectMap = this.getSubjectMap(state);
        const sampleNames = overdueList
          .slice(0, 3)
          .map((c) => `${c.title} (${(subjectMap.get(c.subjectId) || {}).name || 'Subject'})`)
          .join(', ');
        const extra = overdueList.length > 3 ? ` +${overdueList.length - 3} more` : '';
        warnings.push({
          id: 'warn_overdue_chapters',
          severity: overdueList.length >= 3 ? 'critical' : 'warning',
          category: 'Overdue Targets',
          title: `${overdueList.length} chapter${overdueList.length > 1 ? 's' : ''} past target date`,
          message: `Overdue: ${sampleNames}${extra}. Prioritized automatically in Today's Study Planner.`,
          actionView: 'today',
          actionLabel: 'Open Planner'
        });
      }

      // 3. Approaching exam with many pending chapters
      subjectMetrics.forEach((m) => {
        if (m.nearestExam && m.daysToExam !== null && m.daysToExam <= 14 && m.pendingChapters >= 3) {
          warnings.push({
            id: `warn_pressure_${m.subject.id}`,
            severity: 'critical',
            category: 'Exam Pressure',
            title: `${m.subject.name} exam in ${m.daysToExam} day${m.daysToExam === 1 ? '' : 's'} (${m.completionPercent}% done)`,
            message: `${m.pendingChapters} chapters (${Utils.formatDuration(m.pendingMinutes)}) still pending before ${Utils.formatDate(m.nearestExam.date, { includeWeekday: false })}.`,
            actionView: 'subjects',
            actionLabel: 'Review Chapters'
          });
        }
      });

      // 4. Low completion subjects
      const lowSubjects = subjectMetrics.filter(
        (m) => m.totalChapters > 0 && m.completionPercent < lowThreshold
      );
      if (lowSubjects.length > 0) {
        const listStr = lowSubjects.map((m) => `${m.subject.name} (${m.completionPercent}%)`).join(', ');
        warnings.push({
          id: 'warn_low_completion',
          severity: 'warning',
          category: 'Low Preparation',
          title: `${lowSubjects.length} subject${lowSubjects.length > 1 ? 's' : ''} below ${lowThreshold}% completion`,
          message: `Needs focus: ${listStr}.`,
          actionView: 'subjects',
          actionLabel: 'Track Progress'
        });
      }

      return warnings;
    },

    /**
     * Today — Intelligent Rule-Based Study Planner
     * Prioritizes overdue/approaching targets, exam proximity, and workload density.
     * Preserves tasks completed today without generating duplicates.
     */
    generateTodayPlan(state, now = new Date()) {
      const { Utils } = global.ExamFlow;
      const todayStr = Utils.getTodayStr(now);
      const subjectMap = this.getSubjectMap(state);
      const upcomingExams = this.getSortedExams(state, now).filter((e) => !e.isPast);
      const baseDailyBudget = Math.max(60, Number(state.profile.dailyStudyMinutes) || 240);
      const extraQuota =
        state.dailyPlan && state.dailyPlan.date === todayStr
          ? Math.max(0, Number(state.dailyPlan.extraQuotaMinutes) || 0)
          : 0;
      const dailyBudget = baseDailyBudget + extraQuota;
      const plannerMode = (state.settings && state.settings.plannerMode) || 'balanced';

      // Map subject -> nearest upcoming exam days left & pending chapter count
      const subjectExamDays = new Map();
      upcomingExams.forEach((ex) => {
        if (!subjectExamDays.has(ex.subjectId)) {
          subjectExamDays.set(ex.subjectId, Math.max(0, ex.daysDiff));
        }
      });

      const pendingCountBySubject = new Map();
      state.chapters.forEach((ch) => {
        if (!ch.completed) {
          pendingCountBySubject.set(ch.subjectId, (pendingCountBySubject.get(ch.subjectId) || 0) + 1);
        }
      });

      // 1. Completed & snoozed tasks recorded today
      const completedTodayIds =
        state.dailyPlan && state.dailyPlan.date === todayStr && Array.isArray(state.dailyPlan.completedTodayIds)
          ? [...new Set(state.dailyPlan.completedTodayIds)]
          : [];
      const snoozedTodayIds =
        state.dailyPlan && state.dailyPlan.date === todayStr && Array.isArray(state.dailyPlan.snoozedTodayIds)
          ? new Set(state.dailyPlan.snoozedTodayIds)
          : new Set();

      const completedTasks = [];
      const seenChapterIds = new Set();

      completedTodayIds.forEach((chId) => {
        const ch = state.chapters.find((c) => c.id === chId && c.completed);
        if (ch && !seenChapterIds.has(ch.id)) {
          seenChapterIds.add(ch.id);
          const sub = subjectMap.get(ch.subjectId) || { name: 'Subject', color: '#6366f1' };
          completedTasks.push({
            chapterId: ch.id,
            chapterTitle: ch.title,
            subjectId: ch.subjectId,
            subjectName: sub.name,
            subjectColor: sub.color,
            estimatedMinutes: Number(ch.estimatedMinutes) || 60,
            targetDate: ch.targetDate || '',
            difficulty: ch.difficulty || 'medium',
            completed: true,
            priority: 'Done',
            priorityClass: 'done',
            reason: 'Completed today',
            score: 0
          });
        }
      });

      const completedMinutes = completedTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);
      const remainingBudget = Math.max(0, dailyBudget - completedMinutes);

      // 2. Score all remaining pending chapters (excluding completed & snoozed for today)
      const scoredPending = state.chapters
        .filter((ch) => !ch.completed && !seenChapterIds.has(ch.id) && !snoozedTodayIds.has(ch.id))
        .map((ch) => {
          const sub = subjectMap.get(ch.subjectId) || { name: 'Subject', color: '#6366f1' };
          const examDays = subjectExamDays.has(ch.subjectId) ? subjectExamDays.get(ch.subjectId) : null;
          const targetDiff = ch.targetDate ? Utils.diffCalendarDays(todayStr, ch.targetDate) : null;
          const pendingForSub = pendingCountBySubject.get(ch.subjectId) || 1;
          const estMins = Math.max(15, Number(ch.estimatedMinutes) || 60);

          let targetScore = 0;
          let examScore = 0;
          const reasons = [];

          // Target date score
          if (targetDiff !== null) {
            if (targetDiff < 0) {
              const overdueDays = Math.abs(targetDiff);
              targetScore += 130 + Math.min(60, overdueDays * 8);
              reasons.push(`Overdue ${overdueDays}d`);
            } else if (targetDiff === 0) {
              targetScore += 115;
              reasons.push('Due today');
            } else if (targetDiff <= 3) {
              targetScore += 90 - targetDiff * 6;
              reasons.push(`Due in ${targetDiff}d`);
            } else if (targetDiff <= 7) {
              targetScore += 58 - targetDiff * 3;
              reasons.push(`Target in ${targetDiff}d`);
            } else {
              targetScore += Math.max(5, 34 - targetDiff);
            }
          } else {
            targetScore += 15;
          }

          // Exam proximity & density score
          if (examDays !== null) {
            if (examDays <= 3) {
              examScore += 140;
              reasons.push(examDays === 0 ? 'Exam today' : `Exam in ${examDays}d`);
            } else if (examDays <= 7) {
              examScore += 100;
              reasons.push(`Exam in ${examDays}d`);
            } else if (examDays <= 14) {
              examScore += 72;
              reasons.push(`Exam in ${examDays}d`);
            } else if (examDays <= 30) {
              examScore += 42;
              reasons.push(`Exam in ${examDays}d`);
            } else {
              examScore += Math.max(10, 35 - Math.floor(examDays / 5));
            }

            const density = pendingForSub / Math.max(1, examDays);
            examScore += Math.min(60, Math.round(density * 50));
          } else if (reasons.length === 0) {
            reasons.push('Syllabus pace');
          }

          // Apply planner strategy weights
          if (plannerMode === 'exam_crunch') {
            examScore = Math.round(examScore * 1.55);
          } else if (plannerMode === 'backlog_rescue') {
            targetScore = Math.round(targetScore * 1.55);
          }

          const score = targetScore + examScore;

          let priority = 'Normal';
          let priorityClass = 'normal';
          if (score >= 180) {
            priority = 'Critical';
            priorityClass = 'critical';
          } else if (score >= 120) {
            priority = 'High';
            priorityClass = 'high';
          } else if (score >= 70) {
            priority = 'Medium';
            priorityClass = 'medium';
          }

          return {
            chapterId: ch.id,
            chapterTitle: ch.title,
            subjectId: ch.subjectId,
            subjectName: sub.name,
            subjectColor: sub.color,
            estimatedMinutes: estMins,
            targetDate: ch.targetDate || '',
            difficulty: ch.difficulty || 'medium',
            completed: false,
            priority,
            priorityClass,
            reason: reasons[0] || 'Scheduled pace',
            examDays,
            score
          };
        })
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return a.estimatedMinutes - b.estimatedMinutes;
        });

      // 3. Select tasks for remaining daily budget
      const plannedPending = [];
      let allocatedMinutes = 0;
      const maxGraceBudget = Math.round(remainingBudget * 1.15);

      if (remainingBudget > 0 && scoredPending.length > 0) {
        for (const item of scoredPending) {
          if (seenChapterIds.has(item.chapterId)) continue;
          if (plannedPending.length === 0) {
            plannedPending.push(item);
            seenChapterIds.add(item.chapterId);
            allocatedMinutes += item.estimatedMinutes;
          } else if (allocatedMinutes + item.estimatedMinutes <= maxGraceBudget && plannedPending.length < 8) {
            plannedPending.push(item);
            seenChapterIds.add(item.chapterId);
            allocatedMinutes += item.estimatedMinutes;
          }
          if (allocatedMinutes >= remainingBudget) break;
        }
      }

      const upcomingQueue = scoredPending.filter((item) => !seenChapterIds.has(item.chapterId)).slice(0, 6);
      const allTodayTasks = [...plannedPending, ...completedTasks];
      const totalPlannedMinutes = allTodayTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);

      return {
        date: todayStr,
        plannerMode,
        baseDailyBudget,
        extraQuotaMinutes: extraQuota,
        dailyBudgetMinutes: dailyBudget,
        completedMinutes,
        allocatedPendingMinutes: allocatedMinutes,
        totalPlannedMinutes,
        tasks: allTodayTasks,
        pendingTasks: plannedPending,
        completedTasks,
        upcomingQueue,
        snoozedCount: snoozedTodayIds.size,
        totalPendingChapters: scoredPending.length
      };
    },

    /**
     * Computes 7-day study consistency, streak, workload summary, and mock test averages
     */
    getStudyAnalytics(state, now = new Date()) {
      const { Utils } = global.ExamFlow;
      const todayStr = Utils.getTodayStr(now);
      const logs = Array.isArray(state.studyLogs) ? state.studyLogs : [];

      const minsByDate = new Map();
      logs.forEach((l) => {
        if (!l.date) return;
        minsByDate.set(l.date, (minsByDate.get(l.date) || 0) + (Number(l.minutes) || 0));
      });

      const last7Days = [];
      let weeklyMinutes = 0;
      for (let offset = 6; offset >= 0; offset--) {
        const dStr = Utils.addDays(todayStr, -offset);
        const dt = Utils.parseLocalDateTime(dStr, '12:00');
        const label = offset === 0 ? 'Today' : dt.toLocaleDateString('en-US', { weekday: 'short' });
        const mins = minsByDate.get(dStr) || 0;
        weeklyMinutes += mins;
        last7Days.push({ date: dStr, label, minutes: mins });
      }

      // Calculate consecutive day streak ending today or yesterday
      let streakDays = 0;
      let cursorOffset = (minsByDate.get(todayStr) || 0) > 0 ? 0 : -1;
      while (true) {
        const dStr = Utils.addDays(todayStr, cursorOffset);
        if ((minsByDate.get(dStr) || 0) > 0) {
          streakDays++;
          cursorOffset--;
        } else {
          break;
        }
      }

      const mocks = Array.isArray(state.mockTests) ? state.mockTests : [];
      const mockPercentages = mocks
        .filter((m) => Number(m.maxScore) > 0)
        .map((m) => (Number(m.score) / Number(m.maxScore)) * 100);
      const avgMockPercent =
        mockPercentages.length === 0
          ? null
          : Math.round(mockPercentages.reduce((a, b) => a + b, 0) / mockPercentages.length);

      const totalPendingMinutes = state.chapters
        .filter((c) => !c.completed)
        .reduce((sum, c) => sum + (Number(c.estimatedMinutes) || 0), 0);

      const last30Days = [];
      for (let offset = 29; offset >= 0; offset--) {
        const dStr = Utils.addDays(todayStr, -offset);
        const mins = minsByDate.get(dStr) || 0;
        let level = 0;
        if (mins >= 210) level = 4;
        else if (mins >= 140) level = 3;
        else if (mins >= 75) level = 2;
        else if (mins > 0) level = 1;
        last30Days.push({
          date: dStr,
          label: Utils.formatDate(dStr, { includeWeekday: false }),
          minutes: mins,
          level
        });
      }

      const revisedCount = state.chapters.filter((c) => c.completed && c.revised).length;

      return {
        streakDays,
        weeklyMinutes,
        todayLoggedMinutes: minsByDate.get(todayStr) || 0,
        last7Days,
        last30Days,
        avgMockPercent,
        totalMocks: mocks.length,
        totalPendingMinutes,
        revisedCount
      };
    },

    /**
     * What-If Pace & Readiness Simulator
     * Models syllabus finish date and readiness impact under hypothetical daily hours & revision buffer.
     */
    simulatePace(state, { dailyMinutes = 240, bufferDays = 3, now = new Date() } = {}) {
      const { Utils } = global.ExamFlow;
      const todayStr = Utils.getTodayStr(now);
      const safeDailyMins = Math.max(30, Number(dailyMinutes) || 240);
      const safeBuffer = Math.max(0, Number(bufferDays) || 0);

      const pendingMinutes = state.chapters
        .filter((c) => !c.completed)
        .reduce((sum, c) => sum + (Number(c.estimatedMinutes) || 0), 0);

      const daysNeeded = pendingMinutes === 0 ? 0 : Math.ceil(pendingMinutes / safeDailyMins);
      const projectedFinishDate = Utils.addDays(todayStr, daysNeeded);

      const upcomingExams = this.getSortedExams(state, now).filter((e) => !e.isPast);
      const firstExam = upcomingExams[0] || null;
      const daysUntilFirstExam = firstExam ? Math.max(0, firstExam.daysDiff) : null;

      // Simulate per-subject readiness under hypothetical daily study capacity
      const simState = {
        ...state,
        profile: { ...state.profile, dailyStudyMinutes: safeDailyMins }
      };
      const baseMetrics = this.getSubjectMetrics(state, now);
      const simMetrics = this.getSubjectMetrics(simState, now);

      const subjectProjections = simMetrics.map((m, idx) => {
        const before = baseMetrics[idx] ? baseMetrics[idx].readiness.score : m.readiness.score;
        const effectiveDays = m.daysToExam !== null ? Math.max(1, m.daysToExam - safeBuffer) : null;
        const recommendedDailyMins =
          effectiveDays !== null && m.pendingMinutes > 0
            ? Math.ceil(m.pendingMinutes / effectiveDays)
            : 0;
        const feasible = effectiveDays === null || m.pendingMinutes === 0 || recommendedDailyMins <= safeDailyMins;
        return {
          subject: m.subject,
          beforeScore: before,
          simScore: m.readiness.score,
          pendingMinutes: m.pendingMinutes,
          daysToExam: m.daysToExam,
          effectiveDays,
          recommendedDailyMins,
          feasible
        };
      });

      const marginDays =
        daysUntilFirstExam !== null ? daysUntilFirstExam - safeBuffer - daysNeeded : null;

      return {
        dailyMinutes: safeDailyMins,
        bufferDays: safeBuffer,
        pendingMinutes,
        daysNeeded,
        projectedFinishDate,
        firstExam,
        daysUntilFirstExam,
        marginDays,
        subjectProjections
      };
    },

    /**
     * Gap analysis between consecutive upcoming exams for Visual Exam Timeline
     */
    getExamGapAnalysis(state, now = new Date()) {
      const { Utils } = global.ExamFlow;
      const upcoming = this.getSortedExams(state, now).filter((e) => !e.isPast);
      const closeThreshold = Number(state.settings && state.settings.closeExamThresholdDays) || 2;

      return upcoming.map((ex, idx) => {
        const prev = idx > 0 ? upcoming[idx - 1] : null;
        const gapFromPrev = prev ? Utils.diffCalendarDays(prev.date, ex.date) : null;
        let gapStatus = 'safe';
        if (gapFromPrev !== null) {
          if (gapFromPrev <= closeThreshold) gapStatus = 'tight';
          else if (gapFromPrev <= closeThreshold + 2) gapStatus = 'moderate';
        }
        return {
          ...ex,
          gapFromPrev,
          gapStatus
        };
      });
    }
  };

  global.ExamFlow = global.ExamFlow || {};
  global.ExamFlow.Engine = Engine;
})(window);
