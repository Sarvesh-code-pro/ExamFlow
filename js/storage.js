/**
 * ExamFlow LocalStorage Persistence Layer
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'examflow_state_v1';

  const Storage = {
    load() {
      const { Presets, Utils } = global.ExamFlow;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          const initial = Presets.createDemoData({ onboardingComplete: false });
          this.save(initial);
          return initial;
        }
        const parsed = JSON.parse(raw);
        return this.normalize(parsed);
      } catch (err) {
        console.warn('ExamFlow: Failed to load state from LocalStorage, initializing demo state.', err);
        const fallback = Presets.createDemoData({ onboardingComplete: false });
        this.save(fallback);
        return fallback;
      }
    },

    normalize(data) {
      const { Presets, Utils } = global.ExamFlow;
      const base = Presets.createEmptyData({ onboardingComplete: true });
      const today = Utils.getTodayStr();

      const merged = {
        version: 4,
        isDemoData: Boolean(data && data.isDemoData),
        profile: {
          ...base.profile,
          ...(data && data.profile ? data.profile : {})
        },
        settings: {
          ...base.settings,
          ...(data && data.settings ? data.settings : {})
        },
        subjects: Array.isArray(data && data.subjects) ? data.subjects : [],
        chapters: Array.isArray(data && data.chapters) ? data.chapters : [],
        exams: Array.isArray(data && data.exams) ? data.exams : [],
        events: Array.isArray(data && data.events) ? data.events : [],
        mockTests: Array.isArray(data && data.mockTests) ? data.mockTests : [],
        studyLogs: Array.isArray(data && data.studyLogs) ? data.studyLogs : [],
        flashcards: Array.isArray(data && data.flashcards) ? data.flashcards : [],
        examChecklists: data && typeof data.examChecklists === 'object' && data.examChecklists ? data.examChecklists : {},
        dailyPlan: {
          date: today,
          completedTodayIds: [],
          snoozedTodayIds: [],
          extraQuotaMinutes: 0
        }
      };

      if (data && (!data.version || data.version < 4) && !(data.settings && data.settings.themeUserSelected)) {
        merged.settings.theme = 'aurora';
      }

      if (data && data.dailyPlan && data.dailyPlan.date === today) {
        if (Array.isArray(data.dailyPlan.completedTodayIds)) {
          merged.dailyPlan.completedTodayIds = [...new Set(data.dailyPlan.completedTodayIds)];
        }
        if (Array.isArray(data.dailyPlan.snoozedTodayIds)) {
          merged.dailyPlan.snoozedTodayIds = [...new Set(data.dailyPlan.snoozedTodayIds)];
        }
        merged.dailyPlan.extraQuotaMinutes = Math.max(0, Number(data.dailyPlan.extraQuotaMinutes) || 0);
      }

      return merged;
    },

    save(state) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
      } catch (err) {
        console.error('ExamFlow: Failed to save state to LocalStorage.', err);
        return false;
      }
    },

    resetToDemo(existingProfile = {}) {
      const { Presets } = global.ExamFlow;
      const fresh = Presets.createDemoData({
        ...existingProfile,
        onboardingComplete: true
      });
      this.save(fresh);
      return fresh;
    },

    clearAllData(existingProfile = {}) {
      const { Presets } = global.ExamFlow;
      const empty = Presets.createEmptyData({
        ...existingProfile,
        onboardingComplete: true
      });
      this.save(empty);
      return empty;
    }
  };

  global.ExamFlow = global.ExamFlow || {};
  global.ExamFlow.Storage = Storage;
})(window);
