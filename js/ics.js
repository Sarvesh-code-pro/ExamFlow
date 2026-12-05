/**
 * ExamFlow iCalendar (.ics) Exporter (RFC 5545)
 */
(function (global) {
  'use strict';

  function escapeICS(text) {
    return String(text || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function formatDateCompact(dateStr) {
    return dateStr.replace(/-/g, '');
  }

  function formatDateTimeLocalICS(dateObj) {
    const pad = (n) => String(n).padStart(2, '0');
    return (
      dateObj.getFullYear() +
      pad(dateObj.getMonth() + 1) +
      pad(dateObj.getDate()) +
      'T' +
      pad(dateObj.getHours()) +
      pad(dateObj.getMinutes()) +
      '00'
    );
  }

  function formatUTCStamp(dateObj = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return (
      dateObj.getUTCFullYear() +
      pad(dateObj.getUTCMonth() + 1) +
      pad(dateObj.getUTCDate()) +
      'T' +
      pad(dateObj.getUTCHours()) +
      pad(dateObj.getUTCMinutes()) +
      pad(dateObj.getUTCSeconds()) +
      'Z'
    );
  }

  const ICSExporter = {
    buildCalendar(state, scope = 'all') {
      const { Utils, Engine, Presets } = global.ExamFlow;
      const subjectMap = Engine.getSubjectMap(state);
      const dtStamp = formatUTCStamp(new Date());
      const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//ExamFlow//Board Exam & Study Planner//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:ExamFlow Schedule'
      ];

      let eventCount = 0;

      if (scope === 'all' || scope === 'exams') {
        state.exams.forEach((ex) => {
          const sub = subjectMap.get(ex.subjectId);
          const subName = sub ? sub.name : 'Examination';
          const summary = `Exam: ${subName}`;
          const startDt = Utils.parseLocalDateTime(ex.date, ex.time || '10:30');
          if (!startDt) return;
          const endDt = new Date(startDt.getTime() + 3 * 60 * 60 * 1000); // 3h default board exam duration

          lines.push('BEGIN:VEVENT');
          lines.push(`UID:${ex.id}@examflow.app`);
          lines.push(`DTSTAMP:${dtStamp}`);
          if (ex.time) {
            lines.push(`DTSTART:${formatDateTimeLocalICS(startDt)}`);
            lines.push(`DTEND:${formatDateTimeLocalICS(endDt)}`);
          } else {
            lines.push(`DTSTART;VALUE=DATE:${formatDateCompact(ex.date)}`);
            lines.push(`DTEND;VALUE=DATE:${formatDateCompact(Utils.addDays(ex.date, 1))}`);
          }
          lines.push(`SUMMARY:${escapeICS(summary)}`);
          lines.push(`CATEGORIES:EXAMINATION`);
          if (ex.details) {
            lines.push(`DESCRIPTION:${escapeICS(ex.details)}`);
          }
          lines.push('END:VEVENT');
          eventCount++;
        });
      }

      if (scope === 'all' || scope === 'events') {
        state.events.forEach((ev) => {
          const cat = Presets.EVENT_CATEGORIES[ev.category] || Presets.EVENT_CATEGORIES.custom;
          const sub = ev.subjectId ? subjectMap.get(ev.subjectId) : null;
          const descParts = [];
          if (cat.label) descParts.push(`Category: ${cat.label}`);
          if (sub) descParts.push(`Subject: ${sub.name}`);
          if (ev.notes) descParts.push(ev.notes);

          lines.push('BEGIN:VEVENT');
          lines.push(`UID:${ev.id}@examflow.app`);
          lines.push(`DTSTAMP:${dtStamp}`);
          if (ev.time) {
            const startDt = Utils.parseLocalDateTime(ev.date, ev.time);
            const endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
            lines.push(`DTSTART:${formatDateTimeLocalICS(startDt)}`);
            lines.push(`DTEND:${formatDateTimeLocalICS(endDt)}`);
          } else {
            lines.push(`DTSTART;VALUE=DATE:${formatDateCompact(ev.date)}`);
            lines.push(`DTEND;VALUE=DATE:${formatDateCompact(Utils.addDays(ev.date, 1))}`);
          }
          lines.push(`SUMMARY:${escapeICS(ev.title)}`);
          lines.push(`CATEGORIES:${escapeICS(cat.shortLabel.toUpperCase())}`);
          if (descParts.length > 0) {
            lines.push(`DESCRIPTION:${escapeICS(descParts.join(' | '))}`);
          }
          lines.push('END:VEVENT');
          eventCount++;
        });
      }

      lines.push('END:VCALENDAR');
      return { content: lines.join('\r\n') + '\r\n', eventCount };
    },

    downloadICS(state, scope = 'all') {
      const { Utils } = global.ExamFlow;
      const { content, eventCount } = this.buildCalendar(state, scope);
      if (eventCount === 0) {
        Utils.showToast('No exams or events available to export.', 'warning');
        return false;
      }

      const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const suffix = scope === 'all' ? 'full' : scope;
      a.href = url;
      a.download = `examflow-${suffix}-schedule.ics`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      Utils.showToast(`Exported ${eventCount} schedule item${eventCount > 1 ? 's' : ''} to .ics`, 'success');
      return true;
    }
  };

  global.ExamFlow = global.ExamFlow || {};
  global.ExamFlow.ICS = ICSExporter;
})(window);
