/**
 * ExamFlow Utility Helpers
 * Pure helper functions for local-timezone-safe dates, formatting, escaping, and UI feedback.
 */
(function (global) {
  'use strict';

  const Utils = {
    uid(prefix = 'id') {
      return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    },

    escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    pad(n) {
      return String(n).padStart(2, '0');
    },

    /** Returns local YYYY-MM-DD string */
    getTodayStr(baseDate = new Date()) {
      const y = baseDate.getFullYear();
      const m = this.pad(baseDate.getMonth() + 1);
      const d = this.pad(baseDate.getDate());
      return `${y}-${m}-${d}`;
    },

    /** Parses YYYY-MM-DD and optional HH:MM into a local Date object */
    parseLocalDateTime(dateStr, timeStr = '00:00') {
      if (!dateStr) return null;
      const [y, m, d] = dateStr.split('-').map(Number);
      if (!y || !m || !d) return null;
      let hh = 0;
      let mm = 0;
      if (timeStr && /^\d{1,2}:\d{2}$/.test(timeStr)) {
        const parts = timeStr.split(':').map(Number);
        hh = parts[0];
        mm = parts[1];
      }
      return new Date(y, m - 1, d, hh, mm, 0, 0);
    },

    /** Adds N days to a YYYY-MM-DD string and returns YYYY-MM-DD */
    addDays(dateStr, days) {
      const dt = this.parseLocalDateTime(dateStr, '12:00');
      if (!dt) return dateStr;
      dt.setDate(dt.getDate() + days);
      return this.getTodayStr(dt);
    },

    /** Calendar day difference (toStr - fromStr) */
    diffCalendarDays(fromStr, toStr) {
      const a = this.parseLocalDateTime(fromStr, '12:00');
      const b = this.parseLocalDateTime(toStr, '12:00');
      if (!a || !b) return 0;
      return Math.round((b.getTime() - a.getTime()) / 86400000);
    },

    /** Format YYYY-MM-DD as readable e.g. "Mon, 15 Feb 2027" */
    formatDate(dateStr, opts = {}) {
      const dt = this.parseLocalDateTime(dateStr, '12:00');
      if (!dt) return dateStr || '—';
      const { includeWeekday = true, short = false } = opts;
      return dt.toLocaleDateString('en-US', {
        weekday: includeWeekday ? 'short' : undefined,
        day: 'numeric',
        month: short ? 'short' : 'short',
        year: 'numeric'
      });
    },

    /** Format HH:MM (24h) as 12h e.g. "10:30 AM" */
    formatTime(timeStr) {
      if (!timeStr) return 'All day';
      const [hh, mm] = timeStr.split(':').map(Number);
      if (Number.isNaN(hh) || Number.isNaN(mm)) return timeStr;
      const period = hh >= 12 ? 'PM' : 'AM';
      const h12 = hh % 12 || 12;
      return `${h12}:${this.pad(mm)} ${period}`;
    },

    /** Format minutes as e.g. "1h 30m" or "45m" */
    formatDuration(minutes) {
      const mins = Math.max(0, Math.round(Number(minutes) || 0));
      if (mins === 0) return '0m';
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      if (h === 0) return `${m}m`;
      if (m === 0) return `${h}h`;
      return `${h}h ${m}m`;
    },

    /** Compute live countdown breakdown from now to target Date */
    getCountdown(targetDate, now = new Date()) {
      if (!targetDate) {
        return { isPast: true, totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
      }
      const diff = targetDate.getTime() - now.getTime();
      if (diff <= 0) {
        const pastDays = Math.floor(Math.abs(diff) / 86400000);
        return {
          isPast: true,
          totalMs: diff,
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          pastDays
        };
      }
      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      return {
        isPast: false,
        totalMs: diff,
        days,
        hours,
        minutes,
        seconds,
        pastDays: 0
      };
    },

    /** Human-readable relative label for a YYYY-MM-DD date */
    formatRelativeDays(dateStr, todayStr = this.getTodayStr()) {
      const d = this.diffCalendarDays(todayStr, dateStr);
      if (d === 0) return 'Today';
      if (d === 1) return 'Tomorrow';
      if (d === -1) return 'Yesterday';
      if (d > 1) return `In ${d} days`;
      return `${Math.abs(d)} days ago`;
    },

    /** Toast notification helper */
    showToast(message, type = 'info', duration = 3200) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const toast = document.createElement('div');
      toast.className = `toast toast-${type}`;
      const iconMap = {
        success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>',
        error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
      };
      toast.innerHTML = `
        <span class="toast-icon">${iconMap[type] || iconMap.info}</span>
        <span class="toast-msg">${this.escapeHtml(message)}</span>
      `;
      container.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add('show'));
      setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 250);
      }, duration);
    }
  };

  global.ExamFlow = global.ExamFlow || {};
  global.ExamFlow.Utils = Utils;
})(window);
