/**
 * ExamFlow Main Application Controller & UI Renderer
 */
(function (global) {
  'use strict';

  const { Utils, Presets, Storage, Engine, ICS, Audio } = global.ExamFlow;

  const THEMES = [
    { id: 'aurora', label: 'Aurora', desc: 'Deep cosmic navy & electric cyan', swatch: 'linear-gradient(135deg, #22d3ee, #818cf8)' },
    { id: 'emerald', label: 'Emerald', desc: 'Deep obsidian-pine & mint', swatch: 'linear-gradient(135deg, #10b981, #2dd4bf)' },
    { id: 'velvet', label: 'Velvet', desc: 'Plum-charcoal & coral violet', swatch: 'linear-gradient(135deg, #c084fc, #fb7185)' },
    { id: 'obsidian', label: 'Obsidian', desc: 'Carbon black & warm amber', swatch: 'linear-gradient(135deg, #f59e0b, #8b5cf6)' },
    { id: 'daylight', label: 'Daylight', desc: 'Crisp editorial light paper', swatch: 'linear-gradient(135deg, #4f46e5, #0284c7)' }
  ];

  const VIEW_META = {
    dashboard: { title: 'Mission Control', subtitle: 'Your exams. Your preparation. Under control.', quickAdd: 'Add Exam' },
    today: { title: "Today's Smart Study Planner", subtitle: 'Rule-based daily execution queue prioritized by deadlines & exam proximity.', quickAdd: 'Add Chapter' },
    exams: { title: 'Examinations & Gap Timeline', subtitle: 'Proportional exam spacing, board presets, and live countdowns.', quickAdd: 'Add Exam' },
    subjects: { title: 'Subjects & Syllabus', subtitle: 'Track chapter completion, target dates, revisions & readiness scores.', quickAdd: 'Add Subject' },
    events: { title: 'Important Dates & Events', subtitle: 'Practicals, admit cards, pre-boards, and result milestones.', quickAdd: 'Add Event' },
    vault: { title: 'Formula & Revision Flashcards', subtitle: 'Active recall flip-cards for formulas, derivations & key concepts.', quickAdd: 'Add Flashcard' },
    analytics: { title: 'Analytics & Pace Simulator', subtitle: '30-day heatmap, what-if syllabus simulator & mock test tracker.', quickAdd: 'Log Mock Score' },
    calendar: { title: 'Calendar & Export', subtitle: 'Monthly schedule grid and RFC 5545 .ics calendar export.', quickAdd: 'Add Event' },
    settings: { title: 'Settings & Backups', subtitle: 'Student profile, themes, alert thresholds & LocalStorage data.', quickAdd: 'Add Exam' }
  };

  const App = {
    state: null,
    currentView: 'dashboard',
    filters: {
      examsTab: 'all',
      examsQuery: '',
      subjectsQuery: '',
      subjectsChapterFilter: 'all',
      eventsCategory: 'all',
      calYear: new Date().getFullYear(),
      calMonth: new Date().getMonth(),
      calSelectedDate: Utils.getTodayStr(),
      vaultSubject: 'all',
      vaultStatus: 'all',
      vaultIndex: 0,
      vaultFlipped: false,
      simHours: null,
      simBuffer: 3
    },
    focusTimer: {
      active: false,
      running: false,
      chapterId: null,
      chapterTitle: '',
      subjectName: '',
      remainingSeconds: 1500,
      totalSeconds: 1500,
      intervalId: null
    },
    countdownIntervalId: null,

    init() {
      this.state = Storage.load();
      this.filters.simHours = Math.max(1, Math.round(((Number(this.state.profile.dailyStudyMinutes) || 240) / 60) * 2) / 2);
      this.applyTheme((this.state.settings && this.state.settings.theme) || 'aurora');
      this.bindShellEvents();
      this.syncSidebarProfile();
      this.render();
      this.startCountdownTicker();

      if (!this.state.profile.onboardingComplete) {
        this.openOnboardingModal();
      }
    },

    applyTheme(themeId, markExplicit = false) {
      const valid = THEMES.find((t) => t.id === themeId) || THEMES[0];
      document.documentElement.setAttribute('data-theme', valid.id);
      const lbl = document.getElementById('theme-label');
      if (lbl) lbl.textContent = valid.label;
      if (this.state && this.state.settings) {
        this.state.settings.theme = valid.id;
        if (markExplicit) this.state.settings.themeUserSelected = true;
      }
    },

    cycleTheme() {
      const current = (this.state.settings && this.state.settings.theme) || 'aurora';
      const idx = THEMES.findIndex((t) => t.id === current);
      const next = THEMES[(idx + 1) % THEMES.length];
      this.applyTheme(next.id, true);
      this.commit(false);
      Utils.showToast(`Theme switched to ${next.label}`, 'info');
    },

    commit(rerender = true) {
      Storage.save(this.state);
      this.syncSidebarProfile();
      if (rerender) {
        this.render();
      }
    },

    bindShellEvents() {
      // Sidebar & Mobile Bottom Nav clicks
      document.querySelectorAll('[data-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.navigate(btn.dataset.view);
        });
      });

      // Mobile drawer open/close
      const menuBtn = document.getElementById('mobile-menu-btn');
      const closeBtn = document.getElementById('sidebar-close-btn');
      const backdrop = document.getElementById('sidebar-backdrop');
      if (menuBtn) menuBtn.addEventListener('click', () => this.toggleSidebar(true));
      if (closeBtn) closeBtn.addEventListener('click', () => this.toggleSidebar(false));
      if (backdrop) backdrop.addEventListener('click', () => this.toggleSidebar(false));

      // Topbar quick actions
      document.getElementById('quick-add-btn').addEventListener('click', () => {
        if (this.currentView === 'subjects') this.openSubjectModal();
        else if (this.currentView === 'today') this.openChapterModal();
        else if (this.currentView === 'vault') this.openFlashcardModal();
        else if (this.currentView === 'analytics') this.openMockTestModal();
        else if (this.currentView === 'events' || this.currentView === 'calendar') this.openEventModal();
        else this.openExamModal();
      });

      const themeBtn = document.getElementById('theme-cycle-btn');
      if (themeBtn) themeBtn.addEventListener('click', () => this.openThemeStudioModal());
      const mThemeBtn = document.getElementById('mobile-theme-btn');
      if (mThemeBtn) mThemeBtn.addEventListener('click', () => { this.toggleSidebar(false); this.openThemeStudioModal(); });
      const mSearchBtn = document.getElementById('mobile-search-btn');
      if (mSearchBtn) mSearchBtn.addEventListener('click', () => { this.toggleSidebar(false); this.openQuickJumpModal(); });

      const quickSearchBtn = document.getElementById('quick-search-btn');
      if (quickSearchBtn) {
        quickSearchBtn.addEventListener('click', () => this.openQuickJumpModal());
      }

      document.getElementById('quick-export-btn').addEventListener('click', () => {
        ICS.downloadICS(this.state, 'all');
      });

      document.getElementById('profile-card-btn').addEventListener('click', () => {
        this.navigate('settings');
      });

      document.getElementById('sidebar-clear-demo-btn').addEventListener('click', () => {
        this.confirmAction({
          title: 'Remove Sample Demo Data?',
          message: 'This will clear all sample subjects, chapters, exams, and events so you can enter your own timetable from scratch.',
          confirmText: 'Clear Demo Data',
          danger: true,
          onConfirm: () => {
            this.state = Storage.clearAllData(this.state.profile);
            this.render();
            Utils.showToast('Demo data cleared. Ready for your own schedule!', 'success');
          }
        });
      });

      document.getElementById('focus-pill-btn').addEventListener('click', () => {
        this.openFocusModal();
      });

      // Close modal on Escape or backdrop click
      const modalRoot = document.getElementById('modal-root');
      modalRoot.addEventListener('click', (e) => {
        if (e.target === modalRoot) this.closeModal();
      });
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          this.openQuickJumpModal();
          return;
        }
        if (e.key === 'Escape' && !modalRoot.classList.contains('hidden')) {
          this.closeModal();
        }
      });
    },

    toggleSidebar(open) {
      const sb = document.getElementById('sidebar');
      const bd = document.getElementById('sidebar-backdrop');
      if (open) {
        sb.classList.add('open');
        bd.classList.add('open');
      } else {
        sb.classList.remove('open');
        bd.classList.remove('open');
      }
    },

    navigate(view) {
      if (!VIEW_META[view]) return;
      this.currentView = view;
      this.toggleSidebar(false);
      this.render();
      const root = document.getElementById('view-root');
      if (root) root.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'instant' });
    },

    syncSidebarProfile() {
      const { profile, isDemoData } = this.state;
      const name = profile.name || 'Student';
      document.getElementById('sidebar-avatar').textContent = name.charAt(0).toUpperCase();
      document.getElementById('sidebar-student-name').textContent = name;
      document.getElementById('sidebar-student-board').textContent = `${profile.classLevel || 'Class 12'} • ${profile.board || 'CBSE'}`;

      const demoPill = document.getElementById('demo-banner-pill');
      if (demoPill) demoPill.classList.toggle('hidden', !isDemoData);

      // Update live sidebar badges
      const plan = Engine.generateTodayPlan(this.state);
      const pendingToday = plan.pendingTasks.length;
      const todayBadge = document.getElementById('nav-badge-today');
      if (todayBadge) todayBadge.textContent = pendingToday;

      const upcomingExams = Engine.getSortedExams(this.state).filter((e) => !e.isPast).length;
      const examBadge = document.getElementById('nav-badge-exams');
      if (examBadge) examBadge.textContent = upcomingExams;
    },

    render() {
      // Update active nav items
      document.querySelectorAll('[data-view]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === this.currentView);
      });

      const meta = VIEW_META[this.currentView];
      document.getElementById('topbar-title').textContent = meta.title;
      document.getElementById('topbar-subtitle').textContent = meta.subtitle;
      document.getElementById('quick-add-label').textContent = meta.quickAdd;

      this.syncSidebarProfile();
      this.renderContextSlot();

      const root = document.getElementById('view-root');
      switch (this.currentView) {
        case 'dashboard':
          this.renderDashboard(root);
          break;
        case 'today':
          this.renderToday(root);
          break;
        case 'exams':
          this.renderExams(root);
          break;
        case 'subjects':
          this.renderSubjects(root);
          break;
        case 'events':
          this.renderEvents(root);
          break;
        case 'vault':
          this.renderVault(root);
          break;
        case 'analytics':
          this.renderAnalytics(root);
          break;
        case 'calendar':
          this.renderCalendar(root);
          break;
        case 'settings':
          this.renderSettings(root);
          break;
      }
    },

    renderContextSlot() {
      const slot = document.getElementById('context-right-slot');
      if (!slot) return;
      const analytics = Engine.getStudyAnalytics(this.state);
      slot.innerHTML = `
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <span class="streak-pill" title="Consecutive study days">${analytics.streakDays}d Streak • ${Utils.formatDuration(analytics.weeklyMinutes)}/wk</span>
          ${this.currentView === 'dashboard' ? `<button type="button" class="btn btn-secondary btn-xs" id="ctx-sim-btn">What-If Simulator</button>` : ''}
          ${this.currentView === 'dashboard' ? `<button type="button" class="btn btn-ghost btn-xs" id="ctx-vault-btn">Flashcards (${(this.state.flashcards || []).length})</button>` : ''}
        </div>
      `;
      const simBtn = document.getElementById('ctx-sim-btn');
      if (simBtn) simBtn.addEventListener('click', () => this.navigate('analytics'));
      const vBtn = document.getElementById('ctx-vault-btn');
      if (vBtn) vBtn.addEventListener('click', () => this.navigate('vault'));
    },

    /* ========================================================================
       Live 1-Second Countdown Ticker (Updates DOM nodes in-place cleanly)
       ======================================================================== */
    startCountdownTicker() {
      if (this.countdownIntervalId) clearInterval(this.countdownIntervalId);
      this.countdownIntervalId = setInterval(() => {
        const now = new Date();
        // Update any live countdown attributes in current view
        document.querySelectorAll('[data-countdown-dt]').forEach((el) => {
          const iso = el.getAttribute('data-countdown-dt');
          const dt = new Date(Number(iso));
          const cd = Utils.getCountdown(dt, now);
          const mode = el.getAttribute('data-countdown-mode') || 'hero';

          if (cd.isPast) {
            if (mode === 'hero') {
              // Exam just passed -> refresh view once
              this.render();
            } else {
              el.innerHTML = `<span class="badge badge-normal">Completed</span>`;
            }
            return;
          }

          if (mode === 'hero') {
            const dEl = el.querySelector('[data-cd="d"]');
            const hEl = el.querySelector('[data-cd="h"]');
            const mEl = el.querySelector('[data-cd="m"]');
            const sEl = el.querySelector('[data-cd="s"]');
            if (dEl) dEl.textContent = Utils.pad(cd.days);
            if (hEl) hEl.textContent = Utils.pad(cd.hours);
            if (mEl) mEl.textContent = Utils.pad(cd.minutes);
            if (sEl) sEl.textContent = Utils.pad(cd.seconds);
          } else if (mode === 'inline') {
            el.innerHTML = `
              <span class="cd-chip tabular">${cd.days}d</span>
              <span class="cd-chip tabular">${Utils.pad(cd.hours)}h</span>
              <span class="cd-chip tabular">${Utils.pad(cd.minutes)}m</span>
              <span class="cd-chip tabular" style="color:var(--text-muted)">${Utils.pad(cd.seconds)}s</span>
            `;
          }
        });
      }, 1000);
    },

    /* ========================================================================
       1. DASHBOARD VIEW
       ======================================================================== */
    renderDashboard(root) {
      const now = new Date();
      const sortedExams = Engine.getSortedExams(this.state, now);
      const upcomingExams = sortedExams.filter((e) => !e.isPast);
      const nextExam = upcomingExams[0] || null;
      const stats = Engine.getOverallStats(this.state, now);
      const timeline = Engine.getUpcomingTimeline(this.state, now);
      const warnings = Engine.getSmartWarnings(this.state, now);
      const todayPlan = Engine.generateTodayPlan(this.state, now);
      const analytics = Engine.getStudyAnalytics(this.state, now);

      const radius = 34;
      const circumference = 2 * Math.PI * radius;
      const dashOffset = circumference - (stats.completionPercent / 100) * circumference;

      root.innerHTML = `
        <svg width="0" height="0" style="position:absolute">
          <defs>
            <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="var(--accent-primary)"/>
              <stop offset="100%" stop-color="var(--accent-secondary)"/>
            </linearGradient>
          </defs>
        </svg>

        <!-- Row 1: Next Exam Countdown + Overall Preparation -->
        <div class="bento-hero-grid">
          <section class="card hero-countdown">
            ${nextExam ? this.renderHeroCountdownInner(nextExam) : `
              <div>
                <span class="eyebrow">Next Exam Countdown</span>
                <h2 class="hero-subject">No Upcoming Examinations</h2>
                <p class="card-subtitle">Add your exam timetable or load a board preset to start live countdowns.</p>
              </div>
              <div style="display:flex; gap:10px; flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" data-dash-action="add-exam">Add Examination</button>
                <button class="btn btn-secondary btn-sm" data-dash-action="load-preset">Load Board Preset</button>
              </div>
            `}
          </section>

          <section class="card prep-summary-card">
            <div class="card-header" style="margin-bottom:4px;">
              <div>
                <h2 class="card-title">Overall Preparation</h2>
                <p class="card-subtitle">Syllabus completion &amp; average readiness</p>
              </div>
              <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
                <span class="streak-pill" title="Consecutive days with logged study">${analytics.streakDays}d Streak • ${Utils.formatDuration(analytics.weeklyMinutes)}/wk</span>
                <span class="badge badge-${stats.avgStatusClass}" title="Calculated readiness across subjects">
                  Readiness ${stats.avgReadiness}/100 • ${stats.avgStatus}
                </span>
              </div>
            </div>

            <div class="prep-ring-row">
              <div class="ring-wrap">
                <svg viewBox="0 0 84 84">
                  <circle class="ring-bg" cx="42" cy="42" r="${radius}"></circle>
                  <circle class="ring-fg" cx="42" cy="42" r="${radius}"
                    stroke-dasharray="${circumference}"
                    stroke-dashoffset="${dashOffset}"></circle>
                </svg>
                <div class="ring-center">
                  <span class="ring-pct">${stats.completionPercent}%</span>
                  <span class="ring-caption">Done</span>
                </div>
              </div>

              <div class="kpi-mini-grid" style="flex:1;">
                <div class="kpi-mini">
                  <div class="kpi-mini-val">${stats.totalSubjects}</div>
                  <div class="kpi-mini-lbl">Total Subjects</div>
                </div>
                <div class="kpi-mini">
                  <div class="kpi-mini-val">${stats.totalChapters}</div>
                  <div class="kpi-mini-lbl">Total Chapters</div>
                </div>
                <div class="kpi-mini">
                  <div class="kpi-mini-val" style="color:#6ee7b7">${stats.completedChapters}</div>
                  <div class="kpi-mini-lbl">Completed</div>
                </div>
                <div class="kpi-mini">
                  <div class="kpi-mini-val" style="color:#fcd34d">${stats.pendingChapters}</div>
                  <div class="kpi-mini-lbl">Pending Chapters</div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <!-- Smart Warnings Strip -->
        <section class="card" style="margin-bottom:18px;">
          <div class="card-header">
            <div>
              <h2 class="card-title">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                Smart Warnings
              </h2>
              <p class="card-subtitle">Automated alerts for close exams, overdue targets, and low preparation subjects</p>
            </div>
            <span class="badge ${warnings.length ? 'badge-attention' : 'badge-ontrack'}">
              ${warnings.length} Active Alert${warnings.length === 1 ? '' : 's'}
            </span>
          </div>
          ${warnings.length ? `
            <div class="warnings-stack">
              ${warnings.map((w) => `
                <div class="warning-item ${w.severity}">
                  <div class="warning-left">
                    <svg class="warning-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    <div>
                      <div class="warning-title">${Utils.escapeHtml(w.title)}</div>
                      <div class="warning-msg">${Utils.escapeHtml(w.message)}</div>
                    </div>
                  </div>
                  <button class="btn btn-ghost btn-xs" data-nav-go="${w.actionView}">${Utils.escapeHtml(w.actionLabel)}</button>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="warning-item" style="border-color:rgba(16,185,129,0.28); background:rgba(16,185,129,0.06);">
              <div class="warning-left">
                <svg class="warning-icon" style="color:#34d399" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                <div>
                  <div class="warning-title">All Clear — No Urgent Warnings</div>
                  <div class="warning-msg">No closely clustered exams, overdue chapters, or critical completion gaps detected.</div>
                </div>
              </div>
            </div>
          `}
        </section>

        <!-- Row 2: Today's Tasks & Upcoming Events -->
        <div class="dashboard-main-grid">
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                  Today's Study Tasks
                </h2>
                <p class="card-subtitle">
                  ${todayPlan.pendingTasks.length} pending • ${todayPlan.completedTasks.length} done today (${Utils.formatDuration(todayPlan.totalPlannedMinutes)} planned)
                </p>
              </div>
              <button class="btn btn-ghost btn-xs" data-nav-go="today">Open Planner</button>
            </div>

            ${todayPlan.tasks.length ? `
              <div class="task-list">
                ${todayPlan.tasks.slice(0, 5).map((t) => this.renderTaskRowHTML(t, { compact: true })).join('')}
              </div>
            ` : `
              <div class="empty-state" style="padding:24px 16px;">
                <p style="margin-bottom:12px;">No pending chapters to schedule today. Add subjects and chapters to generate your daily study plan.</p>
                <button class="btn btn-primary btn-xs" data-nav-go="subjects">Manage Subjects</button>
              </div>
            `}
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  Upcoming Events &amp; Milestones
                </h2>
                <p class="card-subtitle">Exams, practicals, admit cards, pre-boards &amp; results</p>
              </div>
              <button class="btn btn-ghost btn-xs" data-nav-go="events">View All</button>
            </div>

            ${timeline.length ? `
              <div class="timeline-list">
                ${timeline.slice(0, 6).map((ev) => `
                  <div class="timeline-row">
                    <div style="min-width:0;">
                      <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                        <span class="badge" style="background:${ev.categoryMeta.bg}; border-color:${ev.categoryMeta.border}; color:${ev.categoryMeta.color};">
                          ${Utils.escapeHtml(ev.categoryMeta.shortLabel)}
                        </span>
                        <span style="font-weight:600; font-size:13px;">${Utils.escapeHtml(ev.title)}</span>
                      </div>
                      <div style="font-size:11.5px; color:var(--text-muted); margin-top:3px;">
                        ${Utils.formatDate(ev.date)} ${ev.time ? '• ' + Utils.formatTime(ev.time) : ''}
                      </div>
                    </div>
                    <span class="badge badge-normal tabular">${Utils.formatRelativeDays(ev.date)}</span>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div class="empty-state" style="padding:24px 16px;">
                <p style="margin-bottom:12px;">No upcoming dates recorded yet.</p>
                <button class="btn btn-secondary btn-xs" data-nav-go="events">Add Important Date</button>
              </div>
            `}
          </section>
        </div>

        <!-- Row 3: Subject Progress & Readiness -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                Subject Progress &amp; Readiness
              </h2>
              <p class="card-subtitle">Live syllabus completion and rule-based readiness scores (click any readiness pill for formula breakdown)</p>
            </div>
            <button class="btn btn-ghost btn-xs" data-nav-go="subjects">Manage Chapters</button>
          </div>

          ${stats.subjectMetrics.length ? `
            <div class="grid grid-2">
              ${stats.subjectMetrics.map((m) => `
                <div class="subject-prog-item">
                  <div class="subject-prog-head">
                    <div class="subject-prog-name">
                      <span class="subject-dot" style="background:${m.subject.color};"></span>
                      <span>${Utils.escapeHtml(m.subject.name)}</span>
                    </div>
                    <button type="button" class="badge badge-${m.readiness.statusClass}" data-readiness-sub="${m.subject.id}" title="View Readiness Score breakdown">
                      ${m.readiness.score}/100 • ${m.readiness.status}
                    </button>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${m.completionPercent}%; background:${m.subject.color};"></div>
                  </div>
                  <div class="subject-prog-stats">
                    <span><strong>${m.completionPercent}%</strong> (${m.completedChapters}/${m.totalChapters} chapters)</span>
                    <span style="margin-left:auto;">
                      ${m.nearestExam ? `Exam in ${m.daysToExam}d` : 'No exam set'}
                    </span>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="empty-state">
              <h3>No Subjects Added Yet</h3>
              <p>Add your board subjects and chapters to unlock completion tracking, readiness scores, and smart study planning.</p>
              <button class="btn btn-primary btn-sm" data-dash-action="add-subject">Add Your First Subject</button>
            </div>
          `}
        </section>
      `;

      // Bind dashboard interactions
      root.querySelectorAll('[data-nav-go]').forEach((btn) => {
        btn.addEventListener('click', () => this.navigate(btn.dataset.navGo));
      });
      root.querySelectorAll('[data-readiness-sub]').forEach((btn) => {
        btn.addEventListener('click', () => this.openReadinessModal(btn.dataset.readinessSub));
      });
      const addExamBtn = root.querySelector('[data-dash-action="add-exam"]');
      if (addExamBtn) addExamBtn.addEventListener('click', () => this.openExamModal());
      const loadPresetBtn = root.querySelector('[data-dash-action="load-preset"]');
      if (loadPresetBtn) loadPresetBtn.addEventListener('click', () => this.openPresetModal());
      const addSubBtn = root.querySelector('[data-dash-action="add-subject"]');
      if (addSubBtn) addSubBtn.addEventListener('click', () => this.openSubjectModal());

      this.bindTaskRowActions(root);
    },

    renderHeroCountdownInner(exam) {
      const cd = exam.countdown;
      return `
        <div>
          <div class="hero-top">
            <div>
              <span class="eyebrow">
                <span class="subject-dot" style="background:${exam.subject.color}"></span>
                Next Upcoming Examination
              </span>
              <h2 class="hero-subject">${Utils.escapeHtml(exam.subject.name)}</h2>
            </div>
            <button class="btn btn-ghost btn-xs" data-nav-go="exams">All Exams</button>
          </div>
          <div class="hero-meta">
            <span class="hero-meta-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              ${Utils.formatDate(exam.date)}
            </span>
            <span class="hero-meta-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              ${Utils.formatTime(exam.time)}
            </span>
            ${exam.details ? `<span class="hero-meta-item">${Utils.escapeHtml(exam.details)}</span>` : ''}
          </div>
        </div>

        <div class="countdown-boxes" data-countdown-dt="${exam.dateTime.getTime()}" data-countdown-mode="hero">
          <div class="cd-box">
            <span class="cd-val" data-cd="d">${Utils.pad(cd.days)}</span>
            <span class="cd-lbl">Days</span>
          </div>
          <div class="cd-box">
            <span class="cd-val" data-cd="h">${Utils.pad(cd.hours)}</span>
            <span class="cd-lbl">Hours</span>
          </div>
          <div class="cd-box">
            <span class="cd-val" data-cd="m">${Utils.pad(cd.minutes)}</span>
            <span class="cd-lbl">Minutes</span>
          </div>
          <div class="cd-box">
            <span class="cd-val" data-cd="s">${Utils.pad(cd.seconds)}</span>
            <span class="cd-lbl">Seconds</span>
          </div>
        </div>
      `;
    },

    renderTaskRowHTML(task, opts = {}) {
      const { compact = false } = opts;
      const targetTag = task.targetDate ? `Target: ${Utils.formatDate(task.targetDate, { includeWeekday: false })}` : 'No target date';
      return `
        <div class="task-row ${task.completed ? 'completed' : ''}">
          <button type="button" class="check-btn ${task.completed ? 'checked' : ''}"
            data-toggle-chapter="${task.chapterId}"
            aria-label="${task.completed ? 'Mark chapter incomplete' : 'Mark chapter completed'}">
            ${task.completed ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
          </button>

          <div class="task-body">
            <div class="task-title">${Utils.escapeHtml(task.chapterTitle)}</div>
            <div class="task-meta">
              <span style="display:inline-flex; align-items:center; gap:5px;">
                <span class="subject-dot" style="background:${task.subjectColor}"></span>
                ${Utils.escapeHtml(task.subjectName)}
              </span>
              <span>•</span>
              <span>${Utils.formatDuration(task.estimatedMinutes)}</span>
              ${!compact ? `<span>•</span><span>${targetTag}</span>` : ''}
            </div>
          </div>

          <div class="task-actions">
            <span class="badge badge-${task.priorityClass}">${Utils.escapeHtml(task.priority)}</span>
            ${!compact && !task.completed ? `
              <button type="button" class="btn btn-secondary btn-xs" data-focus-chapter="${task.chapterId}" title="Start Focus Timer">
                Focus
              </button>
            ` : ''}
          </div>
        </div>
      `;
    },

    bindTaskRowActions(container) {
      container.querySelectorAll('[data-toggle-chapter]').forEach((btn) => {
        btn.addEventListener('click', () => this.toggleChapterCompletion(btn.dataset.toggleChapter));
      });
      container.querySelectorAll('[data-focus-chapter]').forEach((btn) => {
        btn.addEventListener('click', () => this.startFocusForChapter(btn.dataset.focusChapter));
      });
    },

    /* ========================================================================
       2. TODAY — SMART STUDY PLANNER VIEW
       ======================================================================== */
    renderToday(root) {
      const plan = Engine.generateTodayPlan(this.state);
      const pctDone = plan.totalPlannedMinutes === 0 ? 0 : Math.min(100, Math.round((plan.completedMinutes / plan.dailyBudgetMinutes) * 100));

      if (this.state.chapters.length === 0) {
        root.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            </div>
            <h3>Your Smart Study Planner is Waiting</h3>
            <p>To generate your daily plan, add your subjects, chapters (with target dates &amp; durations), and exam timetable—or load a sample board preset.</p>
            <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="today-empty-sub">Add Subject &amp; Chapters</button>
              <button class="btn btn-secondary btn-sm" id="today-empty-preset">Load Board Preset</button>
            </div>
          </div>
        `;
        document.getElementById('today-empty-sub').addEventListener('click', () => this.navigate('subjects'));
        document.getElementById('today-empty-preset').addEventListener('click', () => this.openPresetModal());
        return;
      }

      root.innerHTML = `
        <div class="toolbar">
          <div class="pill-tabs" title="Choose how Today's Planner prioritizes your pending chapters">
            <button class="pill-tab ${plan.plannerMode === 'balanced' ? 'active' : ''}" data-plan-mode="balanced">Balanced Auto</button>
            <button class="pill-tab ${plan.plannerMode === 'exam_crunch' ? 'active' : ''}" data-plan-mode="exam_crunch">Exam Crunch</button>
            <button class="pill-tab ${plan.plannerMode === 'backlog_rescue' ? 'active' : ''}" data-plan-mode="backlog_rescue">Backlog Rescue</button>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${plan.snoozedCount > 0 ? `<button class="btn btn-ghost btn-xs" id="today-reset-snooze">Restore Snoozed (${plan.snoozedCount})</button>` : ''}
            ${plan.totalPendingChapters > plan.pendingTasks.length ? `<button class="btn btn-secondary btn-xs" id="today-add-extra">+ Extra Task</button>` : ''}
            <button class="btn btn-ghost btn-xs" id="today-print-btn">Print Plan</button>
          </div>
        </div>

        <div class="grid grid-3" style="margin-bottom:18px;">
          <div class="card">
            <div class="kpi-mini-lbl">Daily Study Target ${plan.extraQuotaMinutes > 0 ? `(+${Utils.formatDuration(plan.extraQuotaMinutes)} extra)` : ''}</div>
            <div style="display:flex; align-items:center; justify-content:space-between; margin-top:4px;">
              <span style="font-size:22px; font-weight:700;">${Utils.formatDuration(plan.dailyBudgetMinutes)}</span>
              <button class="btn btn-ghost btn-xs" id="today-adjust-budget">Adjust</button>
            </div>
          </div>
          <div class="card">
            <div class="kpi-mini-lbl">Completed Today</div>
            <div style="font-size:22px; font-weight:700; color:#6ee7b7; margin-top:4px;">
              ${Utils.formatDuration(plan.completedMinutes)} <span style="font-size:13px; color:var(--text-muted); font-weight:500;">(${plan.completedTasks.length} task${plan.completedTasks.length === 1 ? '' : 's'})</span>
            </div>
          </div>
          <div class="card">
            <div class="kpi-mini-lbl">Remaining Planned Today</div>
            <div style="font-size:22px; font-weight:700; color:#93c5fd; margin-top:4px;">
              ${Utils.formatDuration(plan.allocatedPendingMinutes)} <span style="font-size:13px; color:var(--text-muted); font-weight:500;">(${plan.pendingTasks.length} left)</span>
            </div>
          </div>
        </div>

        <div class="card" style="margin-bottom:18px;">
          <div class="card-header">
            <div>
              <h2 class="card-title">Today's Prioritized Plan — ${Utils.formatDate(plan.date)}</h2>
              <p class="card-subtitle">Automatically prioritizes overdue targets, approaching deadlines, and closer examinations</p>
            </div>
            <span class="badge ${pctDone >= 100 ? 'badge-ontrack' : 'badge-medium'}">${pctDone}% of daily goal</span>
          </div>

          <div class="progress-track" style="margin-bottom:18px;">
            <div class="progress-fill" style="width:${pctDone}%;"></div>
          </div>

          ${plan.tasks.length ? `
            <div class="task-list">
              ${plan.tasks.map((t) => `
                <div class="task-row ${t.completed ? 'completed' : ''}">
                  <button type="button" class="check-btn ${t.completed ? 'checked' : ''}"
                    data-toggle-chapter="${t.chapterId}"
                    aria-label="${t.completed ? 'Undo completion' : 'Mark completed'}">
                    ${t.completed ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
                  </button>

                  <div class="task-body">
                    <div class="task-title">${Utils.escapeHtml(t.chapterTitle)}</div>
                    <div class="task-meta">
                      <span style="display:inline-flex; align-items:center; gap:5px;">
                        <span class="subject-dot" style="background:${t.subjectColor}"></span>
                        ${Utils.escapeHtml(t.subjectName)}
                      </span>
                      <span>•</span>
                      <span>${Utils.formatDuration(t.estimatedMinutes)}</span>
                      <span>•</span>
                      <span>${t.targetDate ? 'Target: ' + Utils.formatDate(t.targetDate, { includeWeekday: false }) : 'No target date'}</span>
                      <span>•</span>
                      <span style="color:#a5b4fc;">${Utils.escapeHtml(t.reason)}</span>
                    </div>
                  </div>

                  <div class="task-actions">
                    <span class="badge badge-${t.priorityClass}">${Utils.escapeHtml(t.priority)}</span>
                    ${!t.completed ? `
                      <button type="button" class="btn btn-secondary btn-xs" data-focus-chapter="${t.chapterId}">
                        Start Focus
                      </button>
                      <button type="button" class="btn btn-ghost btn-xs" data-snooze-chapter="${t.chapterId}" title="Skip for today and load next task">
                        Snooze
                      </button>
                    ` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="empty-state" style="padding:26px;">
              <h3>All Pending Chapters Completed!</h3>
              <p>Every chapter across your subjects is marked complete. Add revision chapters or review past topics anytime.</p>
            </div>
          `}
        </div>

        ${plan.upcomingQueue.length ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Up Next in Queue (Tomorrow &amp; Beyond)</h2>
                <p class="card-subtitle">Remaining pending chapters distributed after today's ${Utils.formatDuration(plan.dailyBudgetMinutes)} study budget</p>
              </div>
              <span class="badge badge-normal">${plan.totalPendingChapters} total pending</span>
            </div>
            <div class="task-list">
              ${plan.upcomingQueue.map((t) => `
                <div class="task-row" style="opacity:0.86;">
                  <div class="task-body">
                    <div class="task-title">${Utils.escapeHtml(t.chapterTitle)}</div>
                    <div class="task-meta">
                      <span style="display:inline-flex; align-items:center; gap:5px;">
                        <span class="subject-dot" style="background:${t.subjectColor}"></span>
                        ${Utils.escapeHtml(t.subjectName)}
                      </span>
                      <span>•</span>
                      <span>${Utils.formatDuration(t.estimatedMinutes)}</span>
                      <span>•</span>
                      <span>${t.targetDate ? 'Target: ' + Utils.formatDate(t.targetDate, { includeWeekday: false }) : 'No target'}</span>
                      <span>•</span>
                      <span>${Utils.escapeHtml(t.reason)}</span>
                    </div>
                  </div>
                  <span class="badge badge-${t.priorityClass}">${Utils.escapeHtml(t.priority)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      `;

      this.bindTaskRowActions(root);
      root.querySelectorAll('[data-plan-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.state.settings.plannerMode = btn.dataset.planMode;
          this.commit(true);
        });
      });
      root.querySelectorAll('[data-snooze-chapter]').forEach((btn) => {
        btn.addEventListener('click', () => this.snoozeChapterToday(btn.dataset.snoozeChapter));
      });
      const resetSnooze = document.getElementById('today-reset-snooze');
      if (resetSnooze) {
        resetSnooze.addEventListener('click', () => {
          if (this.state.dailyPlan) this.state.dailyPlan.snoozedTodayIds = [];
          this.commit(true);
          Utils.showToast('Restored snoozed tasks to Today’s Planner.', 'info');
        });
      }
      const extraBtn = document.getElementById('today-add-extra');
      if (extraBtn) {
        extraBtn.addEventListener('click', () => {
          const todayStr = Utils.getTodayStr();
          if (!this.state.dailyPlan || this.state.dailyPlan.date !== todayStr) {
            this.state.dailyPlan = { date: todayStr, completedTodayIds: [], snoozedTodayIds: [], extraQuotaMinutes: 0 };
          }
          this.state.dailyPlan.extraQuotaMinutes = (this.state.dailyPlan.extraQuotaMinutes || 0) + 60;
          this.commit(true);
          Utils.showToast('Added +1h extra study capacity for today.', 'success');
        });
      }
      const printBtn = document.getElementById('today-print-btn');
      if (printBtn) printBtn.addEventListener('click', () => window.print());
      const adjBtn = document.getElementById('today-adjust-budget');
      if (adjBtn) adjBtn.addEventListener('click', () => this.navigate('settings'));
    },

    /* ========================================================================
       3. EXAMINATIONS VIEW
       ======================================================================== */
    renderExams(root) {
      const now = new Date();
      const sorted = Engine.getSortedExams(this.state, now);
      const q = this.filters.examsQuery.trim().toLowerCase();

      const filtered = sorted.filter((ex) => {
        if (this.filters.examsTab === 'upcoming' && ex.isPast) return false;
        if (this.filters.examsTab === 'past' && !ex.isPast) return false;
        if (q) {
          const hay = `${ex.subject.name} ${ex.details || ''} ${ex.date}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const upcomingCount = sorted.filter((e) => !e.isPast).length;
      const pastCount = sorted.filter((e) => e.isPast).length;
      const gapNodes = Engine.getExamGapAnalysis(this.state, now);

      root.innerHTML = `
        ${gapNodes.length >= 2 ? `
          <section class="card" style="margin-bottom:18px; padding:16px 18px;">
            <div class="card-header" style="margin-bottom:8px;">
              <div>
                <h2 class="card-title">Exam Spacing &amp; Cramming Gap Timeline</h2>
                <p class="card-subtitle">Visualizes buffer days between consecutive upcoming examinations</p>
              </div>
              <span class="badge badge-normal">${gapNodes.length} Upcoming</span>
            </div>
            <div class="exam-gap-strip">
              ${gapNodes.map((g, idx) => `
                ${idx > 0 ? `
                  <div class="gap-bridge ${g.gapStatus}">
                    <span class="badge ${g.gapStatus === 'tight' ? 'badge-critical' : g.gapStatus === 'moderate' ? 'badge-attention' : 'badge-ontrack'}">
                      ${g.gapFromPrev === 0 ? 'Same day!' : `${g.gapFromPrev}d gap`}
                    </span>
                    <div class="gap-line"></div>
                    <span style="font-size:10px; color:var(--text-muted);">${g.gapStatus === 'tight' ? 'Tight' : g.gapStatus === 'moderate' ? 'Moderate' : 'Safe'}</span>
                  </div>
                ` : ''}
                <div class="gap-node" style="border-color:${g.subject.color}55;">
                  <div style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:12.5px;">
                    <span class="subject-dot" style="background:${g.subject.color};"></span>
                    <span>${Utils.escapeHtml(g.subject.name)}</span>
                  </div>
                  <div style="font-size:11.5px; color:var(--text-secondary); margin-top:4px;">${Utils.formatDate(g.date, { includeWeekday: false })}</div>
                  <div class="mono" style="font-size:11px; color:var(--accent-primary); margin-top:2px;">In ${g.daysDiff}d</div>
                </div>
              `).join('')}
            </div>
          </section>
        ` : ''}

        <div class="toolbar">
          <div class="pill-tabs">
            <button class="pill-tab ${this.filters.examsTab === 'all' ? 'active' : ''}" data-ex-tab="all">All (${sorted.length})</button>
            <button class="pill-tab ${this.filters.examsTab === 'upcoming' ? 'active' : ''}" data-ex-tab="upcoming">Upcoming (${upcomingCount})</button>
            <button class="pill-tab ${this.filters.examsTab === 'past' ? 'active' : ''}" data-ex-tab="past">Past (${pastCount})</button>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <div class="search-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input id="exams-search-input" class="search-input" type="search" placeholder="Search subject or details..." value="${Utils.escapeHtml(this.filters.examsQuery)}" />
            </div>
            <button class="btn btn-secondary btn-sm" id="exams-preset-btn">Board Presets</button>
            <button class="btn btn-primary btn-sm" id="exams-add-btn">+ Add Exam</button>
          </div>
        </div>

        ${filtered.length ? `
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${filtered.map((ex) => {
              const dtObj = Utils.parseLocalDateTime(ex.date, ex.time || '10:30');
              const monthLbl = dtObj ? dtObj.toLocaleDateString('en-US', { month: 'short' }) : '';
              const dayLbl = dtObj ? dtObj.getDate() : '';
              const cd = ex.countdown;

              return `
                <div class="exam-card ${ex.isPast ? 'past' : ''}">
                  <div style="display:flex; align-items:center; gap:14px; flex:1; min-width:240px;">
                    <div class="exam-date-pill" style="border-color:${ex.subject.color}55; background:${ex.subject.color}1a;">
                      <span class="exam-date-month">${monthLbl}</span>
                      <span class="exam-date-day">${dayLbl}</span>
                    </div>

                    <div class="exam-info">
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span class="subject-dot" style="background:${ex.subject.color};"></span>
                        <strong style="font-size:15.5px;">${Utils.escapeHtml(ex.subject.name)}</strong>
                        ${ex.isPast ? `<span class="badge badge-normal">Past • ${cd.pastDays === 0 ? 'Today' : cd.pastDays + 'd ago'}</span>` : ''}
                      </div>
                      <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">
                        ${Utils.formatDate(ex.date)} • ${Utils.formatTime(ex.time)}
                        ${ex.details ? ` — ${Utils.escapeHtml(ex.details)}` : ''}
                      </div>
                    </div>
                  </div>

                  <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                    ${!ex.isPast ? `
                      <div class="exam-countdown-inline" data-countdown-dt="${ex.dateTime.getTime()}" data-countdown-mode="inline">
                        <span class="cd-chip tabular">${cd.days}d</span>
                        <span class="cd-chip tabular">${Utils.pad(cd.hours)}h</span>
                        <span class="cd-chip tabular">${Utils.pad(cd.minutes)}m</span>
                        <span class="cd-chip tabular" style="color:var(--text-muted)">${Utils.pad(cd.seconds)}s</span>
                      </div>
                      ${(() => {
                        const cl = (this.state.examChecklists && this.state.examChecklists[ex.id]) || {};
                        const done = ['admitCard', 'syllabusRevised', 'mockPapersDone', 'formulaSheet', 'stationeryReady'].filter((k) => cl[k]).length;
                        return `<button class="btn btn-ghost btn-xs" data-exam-checklist="${ex.id}" title="Exam Day Readiness Checklist">Checklist ${done}/5</button>`;
                      })()}
                    ` : ''}

                    <div style="display:flex; gap:6px;">
                      <button class="icon-btn" data-edit-exam="${ex.id}" title="Edit examination" aria-label="Edit examination">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="icon-btn danger" data-delete-exam="${ex.id}" title="Delete examination" aria-label="Delete examination">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <div class="empty-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
            <h3>No Examinations Found</h3>
            <p>Add your examination dates manually or load an editable CBSE sample board timetable preset to get started.</p>
            <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="exams-empty-add">Add Examination</button>
              <button class="btn btn-secondary btn-sm" id="exams-empty-preset">Load Board Preset</button>
            </div>
          </div>
        `}
      `;

      root.querySelectorAll('[data-ex-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.filters.examsTab = btn.dataset.exTab;
          this.render();
        });
      });

      const searchEl = document.getElementById('exams-search-input');
      if (searchEl) {
        searchEl.addEventListener('input', (e) => {
          this.filters.examsQuery = e.target.value;
          this.render();
          const newInput = document.getElementById('exams-search-input');
          if (newInput) {
            newInput.focus();
            newInput.setSelectionRange(newInput.value.length, newInput.value.length);
          }
        });
      }

      document.getElementById('exams-add-btn').addEventListener('click', () => this.openExamModal());
      document.getElementById('exams-preset-btn').addEventListener('click', () => this.openPresetModal());

      const empAdd = document.getElementById('exams-empty-add');
      if (empAdd) empAdd.addEventListener('click', () => this.openExamModal());
      const empPreset = document.getElementById('exams-empty-preset');
      if (empPreset) empPreset.addEventListener('click', () => this.openPresetModal());

      root.querySelectorAll('[data-edit-exam]').forEach((btn) => {
        btn.addEventListener('click', () => this.openExamModal(btn.dataset.editExam));
      });
      root.querySelectorAll('[data-exam-checklist]').forEach((btn) => {
        btn.addEventListener('click', () => this.openExamChecklistModal(btn.dataset.examChecklist));
      });
      root.querySelectorAll('[data-delete-exam]').forEach((btn) => {
        btn.addEventListener('click', () => this.deleteExam(btn.dataset.deleteExam));
      });
    },

    /* ========================================================================
       4. SUBJECTS & CHAPTERS VIEW
       ======================================================================== */
    renderSubjects(root) {
      const stats = Engine.getOverallStats(this.state);
      const q = this.filters.subjectsQuery.trim().toLowerCase();
      const chFilter = this.filters.subjectsChapterFilter;
      const todayStr = Utils.getTodayStr();

      const metrics = stats.subjectMetrics.filter((m) => {
        if (!q) return true;
        if (m.subject.name.toLowerCase().includes(q)) return true;
        return m.chapters.some((c) => c.title.toLowerCase().includes(q));
      });

      root.innerHTML = `
        <div class="toolbar">
          <div class="pill-tabs">
            <button class="pill-tab ${chFilter === 'all' ? 'active' : ''}" data-ch-filter="all">All Chapters</button>
            <button class="pill-tab ${chFilter === 'pending' ? 'active' : ''}" data-ch-filter="pending">Pending Only</button>
            <button class="pill-tab ${chFilter === 'completed' ? 'active' : ''}" data-ch-filter="completed">Completed Only</button>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <div class="search-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input id="subjects-search-input" class="search-input" type="search" placeholder="Search subjects or chapters..." value="${Utils.escapeHtml(this.filters.subjectsQuery)}" />
            </div>
            <button class="btn btn-secondary btn-sm" id="sub-add-ch-btn">+ Add Chapter</button>
            <button class="btn btn-primary btn-sm" id="sub-add-btn">+ Add Subject</button>
          </div>
        </div>

        ${metrics.length ? `
          <div style="display:flex; flex-direction:column; gap:18px;">
            ${metrics.map((m) => {
              const visibleChapters = m.chapters.filter((ch) => {
                if (chFilter === 'pending' && ch.completed) return false;
                if (chFilter === 'completed' && !ch.completed) return false;
                if (q && !m.subject.name.toLowerCase().includes(q) && !ch.title.toLowerCase().includes(q)) return false;
                return true;
              });

              return `
                <section class="card subject-card">
                  <div class="subject-card-head">
                    <div style="display:flex; align-items:center; gap:12px; min-width:200px;">
                      <span class="subject-dot" style="width:12px; height:12px; background:${m.subject.color};"></span>
                      <div>
                        <div style="display:flex; align-items:center; gap:8px;">
                          <h3 style="margin:0; font-size:16px;">${Utils.escapeHtml(m.subject.name)}</h3>
                          ${m.subject.code ? `<span class="badge badge-normal">Code ${Utils.escapeHtml(m.subject.code)}</span>` : ''}
                        </div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">
                          ${m.completedChapters} of ${m.totalChapters} chapters completed (${m.completionPercent}%) • ${m.pendingChapters} pending
                          ${m.nearestExam ? ` • Exam in ${m.daysToExam}d` : ''}
                        </div>
                      </div>
                    </div>

                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                      <button type="button" class="readiness-meter" data-readiness-sub="${m.subject.id}" title="Click for transparent Readiness Score breakdown">
                        <div>
                          <div style="font-size:10.5px; color:var(--text-muted); text-transform:uppercase;">Readiness</div>
                          <div class="readiness-score-num">${m.readiness.score}<span style="font-size:11px; color:var(--text-muted);">/100</span></div>
                        </div>
                        <span class="badge badge-${m.readiness.statusClass}">${m.readiness.status}</span>
                      </button>

                      <button class="btn btn-secondary btn-xs" data-add-ch-sub="${m.subject.id}">+ Chapter</button>
                      <button class="icon-btn" data-edit-sub="${m.subject.id}" title="Rename / edit subject">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="icon-btn danger" data-delete-sub="${m.subject.id}" title="Delete subject">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </div>

                  <div style="padding:0 20px;">
                    <div class="progress-track" style="height:5px; margin-top:12px;">
                      <div class="progress-fill" style="width:${m.completionPercent}%; background:${m.subject.color};"></div>
                    </div>
                  </div>

                  <div class="subject-card-body">
                    ${visibleChapters.length ? `
                      <div class="task-list">
                        ${visibleChapters.map((ch) => {
                          const targetDiff = ch.targetDate ? Utils.diffCalendarDays(todayStr, ch.targetDate) : null;
                          const isOverdue = !ch.completed && targetDiff !== null && targetDiff < 0;
                          const isDueToday = !ch.completed && targetDiff === 0;
                          return `
                            <div class="task-row ${ch.completed ? 'completed' : ''}">
                              <button type="button" class="check-btn ${ch.completed ? 'checked' : ''}"
                                data-toggle-chapter="${ch.id}"
                                aria-label="${ch.completed ? 'Undo completion' : 'Mark completed'}">
                                ${ch.completed ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
                              </button>

                              <div class="task-body">
                                <div class="task-title">${Utils.escapeHtml(ch.title)}</div>
                                <div class="task-meta">
                                  <span>Est. ${Utils.formatDuration(ch.estimatedMinutes)}</span>
                                  <span>•</span>
                                  <span>${ch.targetDate ? `Target: ${Utils.formatDate(ch.targetDate, { includeWeekday: false })}` : 'No target date'}</span>
                                  ${ch.notes ? `<span>•</span><span>${Utils.escapeHtml(ch.notes)}</span>` : ''}
                                </div>
                              </div>

                              <div class="task-actions">
                                ${ch.difficulty && ch.difficulty !== 'medium' ? `<span class="badge ${ch.difficulty === 'hard' ? 'badge-high' : 'badge-normal'}">${ch.difficulty === 'hard' ? 'Hard' : 'Easy'}</span>` : ''}
                                ${isOverdue ? `<span class="badge badge-critical">Overdue ${Math.abs(targetDiff)}d</span>` : ''}
                                ${isDueToday ? `<span class="badge badge-high">Due Today</span>` : ''}
                                ${ch.completed ? `
                                  <button type="button" class="revise-pill ${ch.revised ? 'revised' : ''}" data-revise-ch="${ch.id}" title="Toggle second-pass revision">
                                    ${ch.revised ? 'Revised ✓' : 'Mark Revised'}
                                  </button>
                                  <span class="badge badge-done">Completed</span>
                                ` : ''}
                                <button class="icon-btn" data-edit-ch="${ch.id}" title="Edit chapter">
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                </button>
                                <button class="icon-btn danger" data-delete-ch="${ch.id}" title="Delete chapter">
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                </button>
                              </div>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    ` : `
                      <p style="margin:6px 0; font-size:13px; color:var(--text-muted);">
                        ${m.chapters.length === 0 ? 'No chapters added to this subject yet.' : 'No chapters match the current filter.'}
                      </p>
                    `}
                  </div>
                </section>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <div class="empty-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
            </div>
            <h3>No Subjects Found</h3>
            <p>Create your first subject (like Physics, Mathematics, or Accountancy) and add chapters with target dates.</p>
            <button class="btn btn-primary btn-sm" id="sub-empty-add">+ Add Subject</button>
          </div>
        `}
      `;

      root.querySelectorAll('[data-ch-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.filters.subjectsChapterFilter = btn.dataset.chFilter;
          this.render();
        });
      });

      const searchEl = document.getElementById('subjects-search-input');
      if (searchEl) {
        searchEl.addEventListener('input', (e) => {
          this.filters.subjectsQuery = e.target.value;
          this.render();
          const newInput = document.getElementById('subjects-search-input');
          if (newInput) {
            newInput.focus();
            newInput.setSelectionRange(newInput.value.length, newInput.value.length);
          }
        });
      }

      document.getElementById('sub-add-btn').addEventListener('click', () => this.openSubjectModal());
      document.getElementById('sub-add-ch-btn').addEventListener('click', () => this.openChapterModal());
      const empAdd = document.getElementById('sub-empty-add');
      if (empAdd) empAdd.addEventListener('click', () => this.openSubjectModal());

      root.querySelectorAll('[data-readiness-sub]').forEach((btn) => {
        btn.addEventListener('click', () => this.openReadinessModal(btn.dataset.readinessSub));
      });
      root.querySelectorAll('[data-add-ch-sub]').forEach((btn) => {
        btn.addEventListener('click', () => this.openChapterModal(null, btn.dataset.addChSub));
      });
      root.querySelectorAll('[data-edit-sub]').forEach((btn) => {
        btn.addEventListener('click', () => this.openSubjectModal(btn.dataset.editSub));
      });
      root.querySelectorAll('[data-delete-sub]').forEach((btn) => {
        btn.addEventListener('click', () => this.deleteSubject(btn.dataset.deleteSub));
      });
      root.querySelectorAll('[data-edit-ch]').forEach((btn) => {
        btn.addEventListener('click', () => this.openChapterModal(btn.dataset.editCh));
      });
      root.querySelectorAll('[data-revise-ch]').forEach((btn) => {
        btn.addEventListener('click', () => this.toggleChapterRevised(btn.dataset.reviseCh));
      });
      root.querySelectorAll('[data-delete-ch]').forEach((btn) => {
        btn.addEventListener('click', () => this.deleteChapter(btn.dataset.deleteCh));
      });

      this.bindTaskRowActions(root);
    },

    /* ========================================================================
       5. IMPORTANT DATES & EVENTS VIEW
       ======================================================================== */
    renderEvents(root) {
      const sorted = Engine.getSortedEvents(this.state);
      const catFilter = this.filters.eventsCategory;
      const filtered = sorted.filter((ev) => catFilter === 'all' || ev.category === catFilter);
      const upcoming = filtered.filter((ev) => !ev.isPast);
      const past = filtered.filter((ev) => ev.isPast).reverse();

      const catTabs = [
        { id: 'all', label: 'All' },
        ...Object.values(Presets.EVENT_CATEGORIES).map((c) => ({ id: c.id, label: c.shortLabel }))
      ];

      root.innerHTML = `
        <div class="toolbar">
          <div class="pill-tabs">
            ${catTabs.map((t) => `
              <button class="pill-tab ${catFilter === t.id ? 'active' : ''}" data-ev-cat="${t.id}">${Utils.escapeHtml(t.label)}</button>
            `).join('')}
          </div>
          <button class="btn btn-primary btn-sm" id="ev-add-btn">+ Add Event</button>
        </div>

        <div class="card" style="margin-bottom:18px;">
          <div class="card-header">
            <div>
              <h2 class="card-title">Upcoming Important Dates</h2>
              <p class="card-subtitle">Chronological milestones with category color coding and countdowns</p>
            </div>
            <span class="badge badge-normal">${upcoming.length} upcoming</span>
          </div>

          ${upcoming.length ? `
            <div class="timeline-list">
              ${upcoming.map((ev) => this.renderEventRowHTML(ev)).join('')}
            </div>
          ` : `
            <div class="empty-state" style="padding:26px;">
              <h3>No Upcoming Events in This Category</h3>
              <p>Add practical exam dates, admit card releases, pre-boards, result dates, or custom reminders.</p>
              <button class="btn btn-primary btn-sm" id="ev-empty-add">+ Add Important Date</button>
            </div>
          `}
        </div>

        ${past.length ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Past Events</h2>
                <p class="card-subtitle">Completed milestones</p>
              </div>
              <span class="badge badge-normal">${past.length}</span>
            </div>
            <div class="timeline-list" style="opacity:0.7;">
              ${past.map((ev) => this.renderEventRowHTML(ev)).join('')}
            </div>
          </div>
        ` : ''}
      `;

      root.querySelectorAll('[data-ev-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.filters.eventsCategory = btn.dataset.evCat;
          this.render();
        });
      });

      document.getElementById('ev-add-btn').addEventListener('click', () => this.openEventModal());
      const empAdd = document.getElementById('ev-empty-add');
      if (empAdd) empAdd.addEventListener('click', () => this.openEventModal());

      root.querySelectorAll('[data-edit-ev]').forEach((btn) => {
        btn.addEventListener('click', () => this.openEventModal(btn.dataset.editEv));
      });
      root.querySelectorAll('[data-delete-ev]').forEach((btn) => {
        btn.addEventListener('click', () => this.deleteEvent(btn.dataset.deleteEv));
      });
    },

    renderEventRowHTML(ev) {
      const c = ev.categoryMeta;
      return `
        <div class="timeline-row" style="flex-wrap:wrap;">
          <div style="flex:1; min-width:220px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="badge" style="background:${c.bg}; border-color:${c.border}; color:${c.color};">
                ${Utils.escapeHtml(c.label)}
              </span>
              ${ev.subject ? `
                <span class="badge badge-normal">
                  <span class="subject-dot" style="background:${ev.subject.color};"></span>
                  ${Utils.escapeHtml(ev.subject.name)}
                </span>
              ` : ''}
            </div>
            <div style="font-size:14.5px; font-weight:600; margin-top:6px;">${Utils.escapeHtml(ev.title)}</div>
            <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">
              ${Utils.formatDate(ev.date)} ${ev.time ? '• ' + Utils.formatTime(ev.time) : ''}
              ${ev.notes ? ' — ' + Utils.escapeHtml(ev.notes) : ''}
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:10px;">
            <span class="badge ${ev.isPast ? 'badge-normal' : 'badge-medium'} tabular">
              ${Utils.formatRelativeDays(ev.date)}
            </span>
            <button class="icon-btn" data-edit-ev="${ev.id}" title="Edit event">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="icon-btn danger" data-delete-ev="${ev.id}" title="Delete event">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>
      `;
    },

    /* ========================================================================
       5B. FORMULA & REVISION FLASHCARDS VAULT
       ======================================================================== */
    renderVault(root) {
      const cards = Array.isArray(this.state.flashcards) ? this.state.flashcards : [];
      const subjectMap = Engine.getSubjectMap(this.state);
      const subFilter = this.filters.vaultSubject;
      const statusFilter = this.filters.vaultStatus;

      const filtered = cards.filter((c) => {
        if (subFilter !== 'all' && c.subjectId !== subFilter) return false;
        if (statusFilter !== 'all' && (c.status || 'review') !== statusFilter) return false;
        return true;
      });

      if (this.filters.vaultIndex >= filtered.length) {
        this.filters.vaultIndex = 0;
      }
      const activeCard = filtered[this.filters.vaultIndex] || null;
      const activeSub = activeCard ? subjectMap.get(activeCard.subjectId) || { name: 'General', color: '#8b5cf6' } : null;

      root.innerHTML = `
        <div class="toolbar">
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <select id="vault-sub-filter" class="search-input" style="padding-left:10px; min-width:170px;">
              <option value="all" ${subFilter === 'all' ? 'selected' : ''}>All Subjects (${cards.length})</option>
              ${this.state.subjects.map((s) => `
                <option value="${s.id}" ${subFilter === s.id ? 'selected' : ''}>${Utils.escapeHtml(s.name)}</option>
              `).join('')}
            </select>
            <div class="pill-tabs">
              <button class="pill-tab ${statusFilter === 'all' ? 'active' : ''}" data-vf-status="all">All</button>
              <button class="pill-tab ${statusFilter === 'review' ? 'active' : ''}" data-vf-status="review">Needs Review</button>
              <button class="pill-tab ${statusFilter === 'confident' ? 'active' : ''}" data-vf-status="confident">Confident</button>
            </div>
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${filtered.length > 1 ? `<button class="btn btn-secondary btn-sm" id="vault-shuffle-btn">Shuffle Deck</button>` : ''}
            <button class="btn btn-primary btn-sm" id="vault-add-btn">+ Add Flashcard</button>
          </div>
        </div>

        ${activeCard ? `
          <div class="flashcard-stage">
            <div class="flashcard-3d ${this.filters.vaultFlipped ? 'flipped' : ''}" id="vault-flip-card" role="button" tabindex="0" aria-label="Flip flashcard">
              <div class="flashcard-face">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="badge badge-normal">
                    <span class="subject-dot" style="background:${activeSub.color};"></span>
                    ${Utils.escapeHtml(activeSub.name)}
                  </span>
                  <span class="badge ${(activeCard.status || 'review') === 'confident' ? 'badge-ontrack' : 'badge-attention'}">
                    ${(activeCard.status || 'review') === 'confident' ? 'Confident' : 'Needs Review'}
                  </span>
                </div>
                <div class="flashcard-prompt">${Utils.escapeHtml(activeCard.front)}</div>
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:11.5px; color:var(--text-muted);">
                  <span>Card ${this.filters.vaultIndex + 1} of ${filtered.length}</span>
                  <span>Click card to reveal formula / answer</span>
                </div>
              </div>

              <div class="flashcard-face flashcard-back">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="badge badge-medium">Answer / Formula</span>
                  <span style="font-size:11.5px; color:var(--text-muted);">${Utils.escapeHtml(activeSub.name)}</span>
                </div>
                <div class="flashcard-answer">${Utils.escapeHtml(activeCard.back)}</div>
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:11.5px; color:var(--text-muted);">
                  <span>Click card to flip back</span>
                  <span>Active Recall Mode</span>
                </div>
              </div>
            </div>

            <div style="display:flex; justify-content:center; gap:10px; margin-top:14px; flex-wrap:wrap;">
              <button class="btn btn-ghost btn-sm" id="vault-prev-btn">&larr; Prev</button>
              <button class="btn btn-secondary btn-sm" id="vault-toggle-status">
                ${(activeCard.status || 'review') === 'confident' ? 'Mark Needs Review' : 'Mark Confident ✓'}
              </button>
              <button class="btn btn-ghost btn-sm" id="vault-next-btn">Next &rarr;</button>
            </div>
          </div>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">All Matching Cards (${filtered.length})</h2>
                <p class="card-subtitle">Manage your active-recall formulas, derivations &amp; key definitions</p>
              </div>
            </div>
            <div class="timeline-list">
              ${filtered.map((fc, idx) => {
                const sub = subjectMap.get(fc.subjectId) || { name: 'General', color: '#8b5cf6' };
                return `
                  <div class="timeline-row" style="flex-wrap:wrap; ${idx === this.filters.vaultIndex ? 'border-color:var(--border-accent);' : ''}">
                    <div style="flex:1; min-width:220px; cursor:pointer;" data-jump-card="${idx}">
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span class="subject-dot" style="background:${sub.color};"></span>
                        <strong style="font-size:13.5px;">${Utils.escapeHtml(fc.front)}</strong>
                        <span class="badge ${(fc.status || 'review') === 'confident' ? 'badge-ontrack' : 'badge-attention'}">
                          ${(fc.status || 'review') === 'confident' ? 'Confident' : 'Needs Review'}
                        </span>
                      </div>
                      <div class="mono" style="font-size:12px; color:var(--text-secondary); margin-top:4px;">${Utils.escapeHtml(fc.back)}</div>
                    </div>
                    <div style="display:flex; gap:6px;">
                      <button class="icon-btn" data-edit-fc="${fc.id}" title="Edit flashcard">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="icon-btn danger" data-delete-fc="${fc.id}" title="Delete flashcard">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        ` : `
          <div class="empty-state">
            <div class="empty-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
            </div>
            <h3>No Flashcards Match This Filter</h3>
            <p>Add formulas, laws, reaction mechanisms, or key definitions to practice rapid active recall before exams.</p>
            <button class="btn btn-primary btn-sm" id="vault-empty-add">+ Add First Flashcard</button>
          </div>
        `}
      `;

      document.getElementById('vault-sub-filter').addEventListener('change', (e) => {
        this.filters.vaultSubject = e.target.value;
        this.filters.vaultIndex = 0;
        this.filters.vaultFlipped = false;
        this.render();
      });
      root.querySelectorAll('[data-vf-status]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.filters.vaultStatus = btn.dataset.vfStatus;
          this.filters.vaultIndex = 0;
          this.filters.vaultFlipped = false;
          this.render();
        });
      });

      const addBtn = document.getElementById('vault-add-btn');
      if (addBtn) addBtn.addEventListener('click', () => this.openFlashcardModal());
      const empAdd = document.getElementById('vault-empty-add');
      if (empAdd) empAdd.addEventListener('click', () => this.openFlashcardModal());

      const flipCard = document.getElementById('vault-flip-card');
      if (flipCard) {
        const doFlip = () => {
          this.filters.vaultFlipped = !this.filters.vaultFlipped;
          flipCard.classList.toggle('flipped', this.filters.vaultFlipped);
        };
        flipCard.addEventListener('click', doFlip);
        flipCard.addEventListener('keydown', (e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            doFlip();
          }
        });
      }

      const prevBtn = document.getElementById('vault-prev-btn');
      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          this.filters.vaultIndex = (this.filters.vaultIndex - 1 + filtered.length) % filtered.length;
          this.filters.vaultFlipped = false;
          this.render();
        });
      }
      const nextBtn = document.getElementById('vault-next-btn');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          this.filters.vaultIndex = (this.filters.vaultIndex + 1) % filtered.length;
          this.filters.vaultFlipped = false;
          this.render();
        });
      }
      const shufBtn = document.getElementById('vault-shuffle-btn');
      if (shufBtn) {
        shufBtn.addEventListener('click', () => {
          this.filters.vaultIndex = Math.floor(Math.random() * filtered.length);
          this.filters.vaultFlipped = false;
          this.render();
          Utils.showToast('Deck shuffled!', 'info');
        });
      }
      const togStatus = document.getElementById('vault-toggle-status');
      if (togStatus && activeCard) {
        togStatus.addEventListener('click', () => {
          activeCard.status = (activeCard.status || 'review') === 'confident' ? 'review' : 'confident';
          this.commit(true);
        });
      }

      root.querySelectorAll('[data-jump-card]').forEach((el) => {
        el.addEventListener('click', () => {
          this.filters.vaultIndex = Number(el.dataset.jumpCard) || 0;
          this.filters.vaultFlipped = false;
          this.render();
        });
      });
      root.querySelectorAll('[data-edit-fc]').forEach((b) => b.addEventListener('click', () => this.openFlashcardModal(b.dataset.editFc)));
      root.querySelectorAll('[data-delete-fc]').forEach((b) => b.addEventListener('click', () => this.deleteFlashcard(b.dataset.deleteFc)));
    },

    /* ========================================================================
       5C. ANALYTICS & WHAT-IF PACE SIMULATOR VIEW
       ======================================================================== */
    renderAnalytics(root) {
      const now = new Date();
      const analytics = Engine.getStudyAnalytics(this.state, now);
      const stats = Engine.getOverallStats(this.state, now);
      const subjectMap = Engine.getSubjectMap(this.state);
      const mocks = [...(this.state.mockTests || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      const simHours = this.filters.simHours || Math.max(1, ((Number(this.state.profile.dailyStudyMinutes) || 240) / 60));
      const simBuffer = Number(this.filters.simBuffer) || 3;
      const simResult = Engine.simulatePace(this.state, {
        dailyMinutes: Math.round(simHours * 60),
        bufferDays: simBuffer,
        now
      });

      // SVG 7-day bar chart scaling
      const maxMins = Math.max(60, ...analytics.last7Days.map((d) => d.minutes), Number(this.state.profile.dailyStudyMinutes) || 240);
      const chartW = 560;
      const chartH = 185;
      const barW = 42;
      const gap = (chartW - 60 - barW * 7) / 6;
      const targetY = Math.round(145 - ((Number(this.state.profile.dailyStudyMinutes) || 240) / maxMins) * 120);

      root.innerHTML = `
        <div class="grid grid-4" style="margin-bottom:18px;">
          <div class="card">
            <div class="kpi-mini-lbl">Study Consistency</div>
            <div style="font-size:24px; font-weight:800; color:var(--accent-amber); margin-top:4px;">${analytics.streakDays} Day${analytics.streakDays === 1 ? '' : 's'}</div>
            <div style="font-size:11.5px; color:var(--text-muted);">Active streak</div>
          </div>
          <div class="card">
            <div class="kpi-mini-lbl">Logged This Week</div>
            <div style="font-size:24px; font-weight:800; color:var(--accent-blue); margin-top:4px;">${Utils.formatDuration(analytics.weeklyMinutes)}</div>
            <div style="font-size:11.5px; color:var(--text-muted);">${Utils.formatDuration(analytics.todayLoggedMinutes)} logged today</div>
          </div>
          <div class="card">
            <div class="kpi-mini-lbl">Mock Paper Average</div>
            <div style="font-size:24px; font-weight:800; color:var(--accent-emerald); margin-top:4px;">${analytics.avgMockPercent !== null ? analytics.avgMockPercent + '%' : '—'}</div>
            <div style="font-size:11.5px; color:var(--text-muted);">${analytics.totalMocks} paper${analytics.totalMocks === 1 ? '' : 's'} logged</div>
          </div>
          <div class="card">
            <div class="kpi-mini-lbl">Pending Syllabus Effort</div>
            <div style="font-size:24px; font-weight:800; margin-top:4px;">${Utils.formatDuration(analytics.totalPendingMinutes)}</div>
            <div style="font-size:11.5px; color:var(--text-muted);">${analytics.revisedCount} chapter${analytics.revisedCount === 1 ? '' : 's'} revised</div>
          </div>
        </div>

        <!-- What-If Readiness & Pace Simulator -->
        <section class="card" style="margin-bottom:18px; border-color:var(--border-accent);">
          <div class="card-header">
            <div>
              <h2 class="card-title">What-If Readiness &amp; Pace Simulator</h2>
              <p class="card-subtitle">Simulate how daily study hours &amp; pre-exam revision buffers affect your completion date and Readiness Scores</p>
            </div>
            <button class="btn btn-primary btn-xs" id="sim-apply-btn">Apply ${simHours}h/day to Profile</button>
          </div>

          <div class="grid grid-2" style="margin-bottom:16px;">
            <div class="preset-card" style="margin:0;">
              <div style="display:flex; justify-content:space-between;">
                <label for="sim-hours-range" style="font-weight:600; font-size:13px;">Hypothetical Daily Study Hours</label>
                <strong class="mono" style="color:var(--accent-primary);">${simHours}h / day</strong>
              </div>
              <input id="sim-hours-range" class="sim-slider" type="range" min="1" max="10" step="0.5" value="${simHours}" />
              <span style="font-size:11.5px; color:var(--text-muted);">Current profile target: ${((Number(this.state.profile.dailyStudyMinutes) || 240) / 60).toFixed(1).replace(/\.0$/, '')}h/day</span>
            </div>

            <div class="preset-card" style="margin:0;">
              <div style="display:flex; justify-content:space-between;">
                <label for="sim-buffer-range" style="font-weight:600; font-size:13px;">Pre-Exam Revision Buffer</label>
                <strong class="mono" style="color:var(--accent-blue);">${simBuffer} day${simBuffer === 1 ? '' : 's'}</strong>
              </div>
              <input id="sim-buffer-range" class="sim-slider" type="range" min="0" max="7" step="1" value="${simBuffer}" />
              <span style="font-size:11.5px; color:var(--text-muted);">Days reserved purely for mock papers before each exam</span>
            </div>
          </div>

          <div class="grid grid-3" style="margin-bottom:14px;">
            <div class="kpi-mini">
              <div class="kpi-mini-lbl">Projected Syllabus Finish</div>
              <div class="kpi-mini-val" style="font-size:16px;">${Utils.formatDate(simResult.projectedFinishDate, { includeWeekday: false })}</div>
              <div style="font-size:11px; color:var(--text-muted);">${simResult.daysNeeded} study day${simResult.daysNeeded === 1 ? '' : 's'} needed</div>
            </div>
            <div class="kpi-mini">
              <div class="kpi-mini-lbl">First Exam Margin</div>
              <div class="kpi-mini-val" style="font-size:16px; color:${simResult.marginDays === null ? 'var(--text-primary)' : simResult.marginDays >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)'};">
                ${simResult.marginDays === null ? 'No exam set' : simResult.marginDays >= 0 ? `+${simResult.marginDays}d surplus` : `${Math.abs(simResult.marginDays)}d deficit`}
              </div>
              <div style="font-size:11px; color:var(--text-muted);">${simResult.firstExam ? `${simResult.firstExam.subject.name} in ${simResult.daysUntilFirstExam}d` : 'Add exam to compare'}</div>
            </div>
            <div class="kpi-mini">
              <div class="kpi-mini-lbl">Remaining Effort</div>
              <div class="kpi-mini-val" style="font-size:16px;">${Utils.formatDuration(simResult.pendingMinutes)}</div>
              <div style="font-size:11px; color:var(--text-muted);">Across all pending chapters</div>
            </div>
          </div>

          ${simResult.subjectProjections.length ? `
            <div class="grid grid-3">
              ${simResult.subjectProjections.map((sp) => {
                const delta = sp.simScore - sp.beforeScore;
                return `
                  <div class="subject-prog-item" style="padding:10px 12px;">
                    <div class="subject-prog-head">
                      <span class="subject-prog-name" style="font-size:12.5px;">
                        <span class="subject-dot" style="background:${sp.subject.color};"></span>
                        ${Utils.escapeHtml(sp.subject.name)}
                      </span>
                      <span class="badge ${sp.feasible ? 'badge-ontrack' : 'badge-risk'}">
                        ${sp.beforeScore} &rarr; ${sp.simScore} ${delta !== 0 ? `(${delta > 0 ? '+' : ''}${delta})` : ''}
                      </span>
                    </div>
                    <div style="font-size:11.5px; color:var(--text-muted);">
                      ${sp.pendingMinutes > 0 ? `Needs ~${Utils.formatDuration(sp.recommendedDailyMins)}/day` : 'Syllabus complete'}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}
        </section>

        <!-- 30-Day Consistency Heatmap -->
        <section class="card" style="margin-bottom:18px;">
          <div class="card-header">
            <div>
              <h2 class="card-title">30-Day Study Activity Heatmap</h2>
              <p class="card-subtitle">Daily logged study intensity over the past 30 days</p>
            </div>
            <button class="btn btn-secondary btn-xs" id="an-log-study">+ Log Study Time</button>
          </div>
          <div class="heatmap-grid">
            ${analytics.last30Days.map((day, idx) => `
              <div class="hm-cell lvl-${day.level}" title="${Utils.escapeHtml(day.label)}: ${Utils.formatDuration(day.minutes)}">
                ${idx === 29 ? 'Now' : ''}
              </div>
            `).join('')}
          </div>
        </section>

        <div class="grid grid-2" style="margin-bottom:18px;">
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Last 7 Days Study Time</h2>
                <p class="card-subtitle">Dashed line shows your daily ${Utils.formatDuration(this.state.profile.dailyStudyMinutes)} target</p>
              </div>
            </div>
            <div class="chart-wrap">
              <svg class="bar-chart-svg" viewBox="0 0 ${chartW} ${chartH}" role="img" aria-label="7-day study minutes chart">
                <defs>
                  <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--accent-primary)"/>
                    <stop offset="100%" stop-color="var(--accent-secondary)"/>
                  </linearGradient>
                </defs>
                <line x1="30" y1="${targetY}" x2="${chartW - 20}" y2="${targetY}" stroke="rgba(16,185,129,0.5)" stroke-dasharray="5 4" stroke-width="1.5"/>
                <text x="${chartW - 22}" y="${Math.max(14, targetY - 5)}" text-anchor="end" fill="#10b981" font-size="10">Daily Goal</text>
                ${analytics.last7Days.map((d, idx) => {
                  const x = Math.round(35 + idx * (barW + gap));
                  const h = d.minutes === 0 ? 4 : Math.max(8, Math.round((d.minutes / maxMins) * 120));
                  const y = 145 - h;
                  return `
                    <g>
                      <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="${d.minutes > 0 ? 'url(#barGrad)' : 'rgba(148,163,184,0.16)'}"></rect>
                      <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" fill="var(--text-secondary)" font-size="10.5">${d.minutes > 0 ? Utils.formatDuration(d.minutes) : '0'}</text>
                      <text x="${x + barW / 2}" y="168" text-anchor="middle" fill="var(--text-muted)" font-size="11">${d.label}</text>
                    </g>
                  `;
                }).join('')}
              </svg>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Subject Workload vs. Time Left</h2>
                <p class="card-subtitle">Estimated hours remaining before each upcoming exam</p>
              </div>
            </div>
            ${stats.subjectMetrics.length ? `
              <div class="subject-progress-list">
                ${stats.subjectMetrics.map((m) => `
                  <div class="subject-prog-item">
                    <div class="subject-prog-head">
                      <div class="subject-prog-name">
                        <span class="subject-dot" style="background:${m.subject.color}"></span>
                        <span>${Utils.escapeHtml(m.subject.name)}</span>
                      </div>
                      <span class="badge badge-${m.readiness.statusClass}">${Utils.formatDuration(m.pendingMinutes)} left</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:12px; color:var(--text-secondary);">
                      <span>${m.pendingChapters} pending chapter${m.pendingChapters === 1 ? '' : 's'}</span>
                      <span>${m.nearestExam ? `${m.daysToExam}d until exam` : 'No exam date'}</span>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `<p style="color:var(--text-muted); font-size:13px;">Add subjects and chapters to view workload distribution.</p>`}
          </section>
        </div>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Mock &amp; Sample Paper Score Tracker</h2>
              <p class="card-subtitle">Record timed practice papers and pre-board marks to monitor exam readiness</p>
            </div>
            <button class="btn btn-primary btn-sm" id="an-add-mock">+ Log Mock Score</button>
          </div>

          ${mocks.length ? `
            <div class="timeline-list">
              ${mocks.map((mk) => {
                const sub = subjectMap.get(mk.subjectId) || { name: 'Subject', color: '#6366f1' };
                const pct = mk.maxScore > 0 ? Math.round((mk.score / mk.maxScore) * 100) : 0;
                const badgeCls = pct >= 80 ? 'ontrack' : pct >= 55 ? 'attention' : 'risk';
                return `
                  <div class="timeline-row" style="flex-wrap:wrap;">
                    <div style="flex:1; min-width:220px;">
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span class="subject-dot" style="background:${sub.color};"></span>
                        <strong style="font-size:14px;">${Utils.escapeHtml(mk.title)}</strong>
                        <span class="badge badge-normal">${Utils.escapeHtml(sub.name)}</span>
                      </div>
                      <div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">
                        ${Utils.formatDate(mk.date)} ${mk.notes ? '• ' + Utils.escapeHtml(mk.notes) : ''}
                      </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:10px;">
                      <span class="badge badge-${badgeCls} tabular">${mk.score}/${mk.maxScore} (${pct}%)</span>
                      <button class="icon-btn" data-edit-mock="${mk.id}" title="Edit mock score">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="icon-btn danger" data-delete-mock="${mk.id}" title="Delete mock score">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="empty-state" style="padding:24px;">
              <h3>No Mock Test Scores Logged Yet</h3>
              <p>Log your sample paper and pre-board scores here to track improvement across subjects.</p>
              <button class="btn btn-primary btn-sm" id="an-empty-mock">+ Log First Mock Score</button>
            </div>
          `}
        </section>
      `;

      document.getElementById('sim-hours-range').addEventListener('input', (e) => {
        this.filters.simHours = parseFloat(e.target.value);
        this.render();
      });
      document.getElementById('sim-buffer-range').addEventListener('input', (e) => {
        this.filters.simBuffer = parseInt(e.target.value, 10);
        this.render();
      });
      document.getElementById('sim-apply-btn').addEventListener('click', () => {
        this.state.profile.dailyStudyMinutes = Math.round(simHours * 60);
        this.commit(true);
        Utils.showToast(`Applied ${simHours}h/day to your study profile & regenerated Today's Plan!`, 'success');
      });

      document.getElementById('an-log-study').addEventListener('click', () => this.openLogStudyModal());
      document.getElementById('an-add-mock').addEventListener('click', () => this.openMockTestModal());
      const empMock = document.getElementById('an-empty-mock');
      if (empMock) empMock.addEventListener('click', () => this.openMockTestModal());
      root.querySelectorAll('[data-edit-mock]').forEach((b) => b.addEventListener('click', () => this.openMockTestModal(b.dataset.editMock)));
      root.querySelectorAll('[data-delete-mock]').forEach((b) => b.addEventListener('click', () => this.deleteMockTest(b.dataset.deleteMock)));
    },

    /* ========================================================================
       6. CALENDAR & EXPORT VIEW
       ======================================================================== */
    renderCalendar(root) {
      const year = this.filters.calYear;
      const month = this.filters.calMonth;
      const firstDay = new Date(year, month, 1);
      const startWeekday = firstDay.getDay(); // 0=Sun
      const gridStart = new Date(year, month, 1 - startWeekday);
      const todayStr = Utils.getTodayStr();
      const monthTitle = firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const showChapters = Boolean(this.state.settings.showChaptersOnCalendar);

      // Build map dateStr -> items
      const dayItemsMap = new Map();
      const pushItem = (dateStr, item) => {
        if (!dateStr) return;
        if (!dayItemsMap.has(dateStr)) dayItemsMap.set(dateStr, []);
        dayItemsMap.get(dateStr).push(item);
      };

      const subjectMap = Engine.getSubjectMap(this.state);
      this.state.exams.forEach((ex) => {
        const sub = subjectMap.get(ex.subjectId);
        pushItem(ex.date, {
          kind: 'exam',
          title: `${sub ? sub.name : 'Exam'} Exam`,
          time: ex.time,
          color: '#8b5cf6',
          bg: 'rgba(139, 92, 246, 0.22)',
          meta: ex.details || 'Examination'
        });
      });

      this.state.events.forEach((ev) => {
        const cat = Presets.EVENT_CATEGORIES[ev.category] || Presets.EVENT_CATEGORIES.custom;
        pushItem(ev.date, {
          kind: 'event',
          title: ev.title,
          time: ev.time,
          color: cat.color,
          bg: cat.bg,
          meta: cat.label
        });
      });

      if (showChapters) {
        this.state.chapters.forEach((ch) => {
          if (!ch.targetDate || ch.completed) return;
          const sub = subjectMap.get(ch.subjectId);
          pushItem(ch.targetDate, {
            kind: 'chapter',
            title: `Target: ${ch.title}`,
            time: '',
            color: sub ? sub.color : '#64748b',
            bg: 'rgba(148, 163, 184, 0.14)',
            meta: `${sub ? sub.name : 'Subject'} • ${Utils.formatDuration(ch.estimatedMinutes)}`
          });
        });
      }

      const cells = [];
      for (let i = 0; i < 42; i++) {
        const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
        const dateStr = Utils.getTodayStr(d);
        cells.push({
          dateStr,
          dayNum: d.getDate(),
          inMonth: d.getMonth() === month,
          items: dayItemsMap.get(dateStr) || []
        });
      }

      const selectedDate = this.filters.calSelectedDate;
      const selectedItems = dayItemsMap.get(selectedDate) || [];

      root.innerHTML = `
        <div class="calendar-layout">
          <section class="card">
            <div class="cal-header">
              <div>
                <h2 class="card-title" style="font-size:17px;">${monthTitle}</h2>
                <p class="card-subtitle">Click any date to inspect items or add an event</p>
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <label style="display:inline-flex; align-items:center; gap:6px; font-size:12px; color:var(--text-secondary); cursor:pointer;">
                  <input type="checkbox" id="cal-toggle-chapters" ${showChapters ? 'checked' : ''} />
                  Chapter targets
                </label>
                <button class="btn btn-ghost btn-xs" id="cal-prev-btn">&larr; Prev</button>
                <button class="btn btn-secondary btn-xs" id="cal-today-btn">Today</button>
                <button class="btn btn-ghost btn-xs" id="cal-next-btn">Next &rarr;</button>
              </div>
            </div>

            <div class="cal-weekdays">
              <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
            </div>

            <div class="cal-grid">
              ${cells.map((c) => `
                <button type="button" class="cal-cell ${c.inMonth ? '' : 'other-month'} ${c.dateStr === todayStr ? 'today' : ''} ${c.dateStr === selectedDate ? 'selected' : ''}"
                  data-cal-date="${c.dateStr}">
                  <span class="cal-day-num">${c.dayNum}</span>
                  ${c.items.slice(0, 2).map((it) => `
                    <span class="cal-pill" style="background:${it.bg}; color:${it.color}; border-left:2px solid ${it.color};">
                      ${Utils.escapeHtml(it.title)}
                    </span>
                  `).join('')}
                  ${c.items.length > 2 ? `<span style="font-size:10px; color:var(--text-muted);">+${c.items.length - 2} more</span>` : ''}
                </button>
              `).join('')}
            </div>
          </section>

          <div style="display:flex; flex-direction:column; gap:18px;">
            <section class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">${Utils.formatDate(selectedDate)}</h2>
                  <p class="card-subtitle">${Utils.formatRelativeDays(selectedDate)}</p>
                </div>
                <button class="btn btn-primary btn-xs" id="cal-add-on-date">+ Add Event</button>
              </div>

              ${selectedItems.length ? `
                <div class="timeline-list">
                  ${selectedItems.map((it) => `
                    <div class="timeline-row">
                      <div>
                        <div style="font-weight:600; font-size:13px; color:${it.color};">${Utils.escapeHtml(it.title)}</div>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">
                          ${it.time ? Utils.formatTime(it.time) + ' • ' : ''}${Utils.escapeHtml(it.meta)}
                        </div>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : `
                <p style="margin:0; font-size:13px; color:var(--text-muted);">No exams, events, or chapter targets scheduled on this date.</p>
              `}
            </section>

            <section class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">Export Calendar (.ics)</h2>
                  <p class="card-subtitle">Import directly into Google Calendar, Apple Calendar, or Outlook</p>
                </div>
              </div>
              <div style="display:flex; flex-direction:column; gap:10px;">
                <button class="btn btn-primary btn-sm" id="ics-export-all">Download Full Schedule (.ics)</button>
                <div class="grid grid-2" style="gap:8px;">
                  <button class="btn btn-secondary btn-xs" id="ics-export-exams">Exams Only (.ics)</button>
                  <button class="btn btn-secondary btn-xs" id="ics-export-events">Events Only (.ics)</button>
                </div>
                <p style="margin:4px 0 0; font-size:11.5px; color:var(--text-muted);">
                  Includes ${this.state.exams.length} exam${this.state.exams.length === 1 ? '' : 's'} and ${this.state.events.length} important event${this.state.events.length === 1 ? '' : 's'} in standard RFC 5545 format.
                </p>
              </div>
            </section>
          </div>
        </div>
      `;

      document.getElementById('cal-prev-btn').addEventListener('click', () => {
        if (this.filters.calMonth === 0) {
          this.filters.calMonth = 11;
          this.filters.calYear -= 1;
        } else {
          this.filters.calMonth -= 1;
        }
        this.render();
      });

      document.getElementById('cal-next-btn').addEventListener('click', () => {
        if (this.filters.calMonth === 11) {
          this.filters.calMonth = 0;
          this.filters.calYear += 1;
        } else {
          this.filters.calMonth += 1;
        }
        this.render();
      });

      document.getElementById('cal-today-btn').addEventListener('click', () => {
        const now = new Date();
        this.filters.calYear = now.getFullYear();
        this.filters.calMonth = now.getMonth();
        this.filters.calSelectedDate = Utils.getTodayStr(now);
        this.render();
      });

      document.getElementById('cal-toggle-chapters').addEventListener('change', (e) => {
        this.state.settings.showChaptersOnCalendar = e.target.checked;
        this.commit(true);
      });

      root.querySelectorAll('[data-cal-date]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.filters.calSelectedDate = btn.dataset.calDate;
          this.render();
        });
      });

      document.getElementById('cal-add-on-date').addEventListener('click', () => {
        this.openEventModal(null, selectedDate);
      });

      document.getElementById('ics-export-all').addEventListener('click', () => ICS.downloadICS(this.state, 'all'));
      document.getElementById('ics-export-exams').addEventListener('click', () => ICS.downloadICS(this.state, 'exams'));
      document.getElementById('ics-export-events').addEventListener('click', () => ICS.downloadICS(this.state, 'events'));
    },

    /* ========================================================================
       7. SETTINGS & DATA VIEW
       ======================================================================== */
    renderSettings(root) {
      const { profile, settings } = this.state;
      const dailyHours = ((Number(profile.dailyStudyMinutes) || 240) / 60).toFixed(1).replace(/\.0$/, '');

      root.innerHTML = `
        <div class="grid grid-2">
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Student Profile &amp; Planner Preferences</h2>
                <p class="card-subtitle">Saved automatically in browser LocalStorage</p>
              </div>
            </div>
            <form id="settings-profile-form" class="form-grid">
              <div class="field">
                <label for="set-name">Student Name</label>
                <input id="set-name" type="text" required value="${Utils.escapeHtml(profile.name)}" />
              </div>
              <div class="form-row-2">
                <div class="field">
                  <label for="set-class">Class / Grade</label>
                  <select id="set-class">
                    ${['Class 10', 'Class 11', 'Class 12', 'Undergraduate', 'Competitive Exam'].map((c) => `
                      <option value="${c}" ${profile.classLevel === c ? 'selected' : ''}>${c}</option>
                    `).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="set-board">Examination Board</label>
                  <select id="set-board">
                    ${['CBSE', 'ICSE / ISC', 'State Board', 'IB', 'Cambridge', 'Other'].map((b) => `
                      <option value="${b}" ${profile.board === b ? 'selected' : ''}>${b}</option>
                    `).join('')}
                  </select>
                </div>
              </div>
              <div class="form-row-2">
                <div class="field">
                  <label for="set-hours">Daily Study Target (Hours)</label>
                  <input id="set-hours" type="number" min="1" max="14" step="0.5" required value="${dailyHours}" />
                </div>
                <div class="field">
                  <label for="set-close-days">Close Exam Alert Gap (Days)</label>
                  <input id="set-close-days" type="number" min="0" max="7" required value="${settings.closeExamThresholdDays}" />
                </div>
              </div>
              <div class="field">
                <label for="set-low-pct">Low Completion Warning Threshold (%)</label>
                <input id="set-low-pct" type="number" min="10" max="80" required value="${settings.lowCompletionThreshold}" />
              </div>
              <div>
                <button type="submit" class="btn btn-primary btn-sm">Save Profile &amp; Settings</button>
              </div>
            </form>
          </section>

          <section class="card" style="display:flex; flex-direction:column; gap:16px;">
            <div class="card-header" style="margin-bottom:0;">
              <div>
                <h2 class="card-title">Data Management &amp; Backups</h2>
                <p class="card-subtitle">Manage demo datasets, JSON backups, or reset your workspace</p>
              </div>
            </div>

            <div class="preset-card">
              <strong>Appearance &amp; Theme</strong>
              <span style="font-size:12.5px; color:var(--text-secondary);">Switch between high-craft dark and daylight editorial themes.</span>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                ${THEMES.map((t) => `
                  <button type="button" class="btn ${(settings.theme || 'obsidian') === t.id ? 'btn-primary' : 'btn-secondary'} btn-xs" data-set-theme="${t.id}">
                    ${t.label}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="preset-card">
              <strong>Board Timetable Presets (Editable Sample Dates)</strong>
              <span style="font-size:12.5px; color:var(--text-secondary);">Load CBSE Class 12 Science, Commerce, or Class 10 sample timetables.</span>
              <div><button class="btn btn-secondary btn-xs" id="set-open-presets">Choose Board Preset</button></div>
            </div>

            <div class="preset-card">
              <strong>JSON Backup &amp; Restore</strong>
              <span style="font-size:12.5px; color:var(--text-secondary);">Export all subjects, chapters, exams, and events to a JSON file, or restore from a backup.</span>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button class="btn btn-secondary btn-xs" id="set-export-json">Export JSON Backup</button>
                <label class="btn btn-ghost btn-xs" style="cursor:pointer;">
                  Import JSON Backup
                  <input type="file" id="set-import-json" accept="application/json,.json" hidden />
                </label>
              </div>
            </div>

            <div class="preset-card" style="border-color:rgba(245,158,11,0.28);">
              <strong>Reset Demo Data / Clear Workspace</strong>
              <span style="font-size:12.5px; color:var(--text-secondary);">Restore the built-in sample dataset for exploration, or clear everything to start clean.</span>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button class="btn btn-secondary btn-xs" id="set-reset-demo">Reset Demo Data</button>
                <button class="btn btn-danger btn-xs" id="set-clear-all">Erase All Data</button>
              </div>
            </div>
          </section>
        </div>
      `;

      document.getElementById('settings-profile-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('set-name').value.trim();
        const hours = parseFloat(document.getElementById('set-hours').value);
        const closeDays = parseInt(document.getElementById('set-close-days').value, 10);
        const lowPct = parseInt(document.getElementById('set-low-pct').value, 10);

        if (!name || Number.isNaN(hours) || hours < 1) {
          Utils.showToast('Please enter a valid name and daily study hours.', 'error');
          return;
        }

        this.state.profile.name = name;
        this.state.profile.classLevel = document.getElementById('set-class').value;
        this.state.profile.board = document.getElementById('set-board').value;
        this.state.profile.dailyStudyMinutes = Math.round(hours * 60);
        this.state.settings.closeExamThresholdDays = Number.isNaN(closeDays) ? 2 : closeDays;
        this.state.settings.lowCompletionThreshold = Number.isNaN(lowPct) ? 40 : lowPct;

        this.commit(true);
        Utils.showToast('Settings saved & study plan updated.', 'success');
      });

      root.querySelectorAll('[data-set-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.applyTheme(btn.dataset.setTheme, true);
          this.commit(true);
          Utils.showToast(`Theme set to ${btn.textContent.trim()}`, 'info');
        });
      });

      document.getElementById('set-open-presets').addEventListener('click', () => this.openPresetModal());

      document.getElementById('set-export-json').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `examflow-backup-${Utils.getTodayStr()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Utils.showToast('Backup JSON downloaded.', 'success');
      });

      document.getElementById('set-import-json').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            this.state = Storage.normalize(parsed);
            this.state.profile.onboardingComplete = true;
            this.commit(true);
            Utils.showToast('Backup restored successfully!', 'success');
          } catch (err) {
            Utils.showToast('Invalid backup JSON file.', 'error');
          }
        };
        reader.readAsText(file);
      });

      document.getElementById('set-reset-demo').addEventListener('click', () => {
        this.confirmAction({
          title: 'Reset to Sample Demo Data?',
          message: 'This will replace your current subjects, chapters, exams, and events with the ExamFlow sample demo dataset.',
          confirmText: 'Reset Demo Data',
          danger: true,
          onConfirm: () => {
            this.state = Storage.resetToDemo(this.state.profile);
            this.render();
            Utils.showToast('Sample demo dataset restored.', 'success');
          }
        });
      });

      document.getElementById('set-clear-all').addEventListener('click', () => {
        this.confirmAction({
          title: 'Erase All Data?',
          message: 'All subjects, chapters, exams, and events will be permanently deleted from LocalStorage.',
          confirmText: 'Erase Everything',
          danger: true,
          onConfirm: () => {
            this.state = Storage.clearAllData(this.state.profile);
            this.render();
            Utils.showToast('All data erased.', 'info');
          }
        });
      });
    },

    /* ========================================================================
       CORE MUTATION HANDLERS (CRUD + Completion)
       ======================================================================== */
    logStudyMinutes(minutes, subjectId = '', label = 'Study session') {
      const todayStr = Utils.getTodayStr();
      if (!Array.isArray(this.state.studyLogs)) this.state.studyLogs = [];
      this.state.studyLogs.push({
        date: todayStr,
        minutes: Math.max(5, Math.round(Number(minutes) || 0)),
        subjectId,
        label
      });
    },

    toggleChapterCompletion(chapterId) {
      const ch = this.state.chapters.find((c) => c.id === chapterId);
      if (!ch) return;

      const todayStr = Utils.getTodayStr();
      if (!this.state.dailyPlan || this.state.dailyPlan.date !== todayStr) {
        this.state.dailyPlan = { date: todayStr, completedTodayIds: [], snoozedTodayIds: [], extraQuotaMinutes: 0 };
      }

      ch.completed = !ch.completed;
      ch.completedAt = ch.completed ? todayStr : null;

      if (ch.completed) {
        if (!this.state.dailyPlan.completedTodayIds.includes(ch.id)) {
          this.state.dailyPlan.completedTodayIds.push(ch.id);
          this.logStudyMinutes(ch.estimatedMinutes || 60, ch.subjectId, `Completed: ${ch.title}`);
        }
        Utils.showToast(`Completed "${ch.title}"`, 'success');
      } else {
        this.state.dailyPlan.completedTodayIds = this.state.dailyPlan.completedTodayIds.filter((id) => id !== ch.id);
        Utils.showToast(`Marked "${ch.title}" as pending`, 'info');
      }

      this.commit(true);
    },

    snoozeChapterToday(chapterId) {
      const todayStr = Utils.getTodayStr();
      if (!this.state.dailyPlan || this.state.dailyPlan.date !== todayStr) {
        this.state.dailyPlan = { date: todayStr, completedTodayIds: [], snoozedTodayIds: [], extraQuotaMinutes: 0 };
      }
      if (!Array.isArray(this.state.dailyPlan.snoozedTodayIds)) {
        this.state.dailyPlan.snoozedTodayIds = [];
      }
      if (!this.state.dailyPlan.snoozedTodayIds.includes(chapterId)) {
        this.state.dailyPlan.snoozedTodayIds.push(chapterId);
      }
      this.commit(true);
      Utils.showToast('Task snoozed for today & replaced with next priority.', 'info');
    },

    toggleChapterRevised(chapterId) {
      const ch = this.state.chapters.find((c) => c.id === chapterId);
      if (!ch) return;
      ch.revised = !ch.revised;
      this.commit(true);
      Utils.showToast(ch.revised ? `Marked "${ch.title}" as revised!` : `Removed revised mark from "${ch.title}"`, 'info');
    },

    deleteMockTest(mockId) {
      const mk = (this.state.mockTests || []).find((m) => m.id === mockId);
      if (!mk) return;
      this.confirmAction({
        title: 'Delete Mock Score?',
        message: `Remove "${mk.title}" (${mk.score}/${mk.maxScore})?`,
        confirmText: 'Delete Score',
        danger: true,
        onConfirm: () => {
          this.state.mockTests = this.state.mockTests.filter((m) => m.id !== mockId);
          this.commit(true);
          Utils.showToast('Mock score deleted.', 'info');
        }
      });
    },

    deleteExam(examId) {
      const ex = this.state.exams.find((e) => e.id === examId);
      if (!ex) return;
      const sub = this.state.subjects.find((s) => s.id === ex.subjectId);
      this.confirmAction({
        title: 'Delete Examination?',
        message: `Remove ${sub ? sub.name : 'this'} examination scheduled on ${Utils.formatDate(ex.date)}?`,
        confirmText: 'Delete Exam',
        danger: true,
        onConfirm: () => {
          this.state.exams = this.state.exams.filter((e) => e.id !== examId);
          this.state.isDemoData = false;
          this.commit(true);
          Utils.showToast('Examination deleted.', 'info');
        }
      });
    },

    deleteSubject(subjectId) {
      const sub = this.state.subjects.find((s) => s.id === subjectId);
      if (!sub) return;
      const chCount = this.state.chapters.filter((c) => c.subjectId === subjectId).length;
      const exCount = this.state.exams.filter((e) => e.subjectId === subjectId).length;

      this.confirmAction({
        title: `Delete "${sub.name}"?`,
        message: `This will also delete ${chCount} linked chapter(s) and ${exCount} linked exam(s). This action cannot be undone.`,
        confirmText: 'Delete Subject',
        danger: true,
        onConfirm: () => {
          const removedChapterIds = new Set(
            this.state.chapters.filter((c) => c.subjectId === subjectId).map((c) => c.id)
          );
          this.state.subjects = this.state.subjects.filter((s) => s.id !== subjectId);
          this.state.chapters = this.state.chapters.filter((c) => c.subjectId !== subjectId);
          this.state.exams = this.state.exams.filter((e) => e.subjectId !== subjectId);
          this.state.events = this.state.events.map((ev) => (ev.subjectId === subjectId ? { ...ev, subjectId: '' } : ev));
          if (this.state.dailyPlan) {
            this.state.dailyPlan.completedTodayIds = this.state.dailyPlan.completedTodayIds.filter(
              (id) => !removedChapterIds.has(id)
            );
          }
          this.state.isDemoData = false;
          this.commit(true);
          Utils.showToast(`Deleted subject "${sub.name}".`, 'info');
        }
      });
    },

    deleteChapter(chapterId) {
      const ch = this.state.chapters.find((c) => c.id === chapterId);
      if (!ch) return;
      this.confirmAction({
        title: 'Delete Chapter?',
        message: `Remove "${ch.title}" from your syllabus tracker?`,
        confirmText: 'Delete Chapter',
        danger: true,
        onConfirm: () => {
          this.state.chapters = this.state.chapters.filter((c) => c.id !== chapterId);
          if (this.state.dailyPlan) {
            this.state.dailyPlan.completedTodayIds = this.state.dailyPlan.completedTodayIds.filter((id) => id !== chapterId);
          }
          this.state.isDemoData = false;
          this.commit(true);
          Utils.showToast('Chapter deleted.', 'info');
        }
      });
    },

    deleteEvent(eventId) {
      const ev = this.state.events.find((e) => e.id === eventId);
      if (!ev) return;
      this.confirmAction({
        title: 'Delete Important Date?',
        message: `Remove "${ev.title}" (${Utils.formatDate(ev.date)})?`,
        confirmText: 'Delete Event',
        danger: true,
        onConfirm: () => {
          this.state.events = this.state.events.filter((e) => e.id !== eventId);
          this.state.isDemoData = false;
          this.commit(true);
          Utils.showToast('Event deleted.', 'info');
        }
      });
    },

    /* ========================================================================
       MODALS (Onboarding, Exam, Subject, Chapter, Event, Preset, Readiness, Focus, Confirm)
       ======================================================================== */
    openModal(html, { wide = false } = {}) {
      const root = document.getElementById('modal-root');
      root.innerHTML = `<div class="modal-panel ${wide ? 'wide' : ''}">${html}</div>`;
      root.classList.remove('hidden');
      const closeBtn = root.querySelector('[data-close-modal]');
      if (closeBtn) closeBtn.addEventListener('click', () => this.closeModal());
    },

    closeModal() {
      const root = document.getElementById('modal-root');
      root.classList.add('hidden');
      root.innerHTML = '';
    },

    confirmAction({ title, message, confirmText = 'Confirm', danger = false, onConfirm }) {
      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${Utils.escapeHtml(title)}</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <p style="margin:0; color:var(--text-secondary); font-size:13.5px;">${Utils.escapeHtml(message)}</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost btn-sm" id="confirm-cancel-btn">Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" id="confirm-ok-btn">${Utils.escapeHtml(confirmText)}</button>
        </div>
      `);
      document.getElementById('confirm-cancel-btn').addEventListener('click', () => this.closeModal());
      document.getElementById('confirm-ok-btn').addEventListener('click', () => {
        this.closeModal();
        if (onConfirm) onConfirm();
      });
    },

    openOnboardingModal() {
      const { profile } = this.state;
      this.openModal(`
        <div class="modal-header">
          <div>
            <h3 class="modal-title">Welcome to ExamFlow</h3>
            <p style="margin:2px 0 0; font-size:12px; color:var(--text-muted);">Your exams. Your preparation. Under control.</p>
          </div>
        </div>
        <form id="onboard-form">
          <div class="modal-body form-grid">
            <p style="margin:0; font-size:13px; color:var(--text-secondary);">
              Set up your student profile below. All your data stays securely in your browser's LocalStorage—no login required.
            </p>
            <div class="field">
              <label for="ob-name">Your Name</label>
              <input id="ob-name" type="text" required placeholder="e.g., Aarav Sharma" value="${Utils.escapeHtml(profile.name)}" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="ob-class">Class / Level</label>
                <select id="ob-class">
                  <option value="Class 12" selected>Class 12</option>
                  <option value="Class 10">Class 10</option>
                  <option value="Class 11">Class 11</option>
                  <option value="Undergraduate">Undergraduate</option>
                </select>
              </div>
              <div class="field">
                <label for="ob-board">Board</label>
                <select id="ob-board">
                  <option value="CBSE" selected>CBSE</option>
                  <option value="ICSE / ISC">ICSE / ISC</option>
                  <option value="State Board">State Board</option>
                  <option value="IB">IB</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="ob-hours">Daily Study Budget (Hours)</label>
              <input id="ob-hours" type="number" min="1" max="14" step="0.5" value="4" required />
            </div>
          </div>
          <div class="modal-footer" style="justify-content:space-between; flex-wrap:wrap;">
            <button type="button" class="btn btn-ghost btn-sm" id="ob-start-empty">Start Fresh (Empty)</button>
            <button type="submit" class="btn btn-primary btn-sm">Explore with Sample Demo Data</button>
          </div>
        </form>
      `);

      const applyProfile = () => {
        const name = document.getElementById('ob-name').value.trim() || 'Student';
        const classLevel = document.getElementById('ob-class').value;
        const board = document.getElementById('ob-board').value;
        const hours = parseFloat(document.getElementById('ob-hours').value) || 4;
        return {
          name,
          classLevel,
          board,
          dailyStudyMinutes: Math.round(hours * 60),
          onboardingComplete: true
        };
      };

      document.getElementById('ob-start-empty').addEventListener('click', () => {
        this.state = Storage.clearAllData(applyProfile());
        this.closeModal();
        this.render();
        Utils.showToast('Welcome! Add your subjects and exam dates to begin.', 'success');
      });

      document.getElementById('onboard-form').addEventListener('submit', (e) => {
        e.preventDefault();
        this.state = Storage.resetToDemo(applyProfile());
        this.closeModal();
        this.render();
        Utils.showToast('Sample demo loaded! Edit or clear anytime.', 'success');
      });
    },

    openExamModal(examId = null) {
      const editing = examId ? this.state.exams.find((e) => e.id === examId) : null;
      const defaultDate = Utils.addDays(Utils.getTodayStr(), 14);

      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${editing ? 'Edit Examination' : 'Add Examination'}</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form id="exam-form">
          <div class="modal-body form-grid">
            <div class="field">
              <label for="ex-subject">Subject</label>
              <select id="ex-subject" required>
                ${this.state.subjects.map((s) => `
                  <option value="${s.id}" ${editing && editing.subjectId === s.id ? 'selected' : ''}>${Utils.escapeHtml(s.name)}</option>
                `).join('')}
                <option value="__new__">+ Create a New Subject...</option>
              </select>
            </div>
            <div class="field hidden" id="ex-new-sub-wrap">
              <label for="ex-new-sub-name">New Subject Name</label>
              <input id="ex-new-sub-name" type="text" placeholder="e.g., Biology" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="ex-date">Examination Date</label>
                <input id="ex-date" type="date" required value="${editing ? editing.date : defaultDate}" />
              </div>
              <div class="field">
                <label for="ex-time">Examination Time</label>
                <input id="ex-time" type="time" required value="${editing ? editing.time : '10:30'}" />
              </div>
            </div>
            <div class="field">
              <label for="ex-details">Optional Details (Paper Code, Center, Notes)</label>
              <textarea id="ex-details" rows="2" placeholder="e.g., Code 042 • 70 Marks Theory • Room 12">${editing ? Utils.escapeHtml(editing.details || '') : ''}</textarea>
            </div>
            <div id="ex-form-error" class="field-error hidden"></div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">${editing ? 'Save Changes' : 'Add Examination'}</button>
          </div>
        </form>
      `);

      const subSelect = document.getElementById('ex-subject');
      const newWrap = document.getElementById('ex-new-sub-wrap');
      const syncNewSub = () => {
        newWrap.classList.toggle('hidden', subSelect.value !== '__new__');
      };
      if (this.state.subjects.length === 0) subSelect.value = '__new__';
      syncNewSub();
      subSelect.addEventListener('change', syncNewSub);
      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));

      document.getElementById('exam-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const errBox = document.getElementById('ex-form-error');
        let subjectId = subSelect.value;
        const date = document.getElementById('ex-date').value;
        const time = document.getElementById('ex-time').value;
        const details = document.getElementById('ex-details').value.trim();

        if (subjectId === '__new__') {
          const newName = document.getElementById('ex-new-sub-name').value.trim();
          if (!newName) {
            errBox.textContent = 'Please enter a name for the new subject.';
            errBox.classList.remove('hidden');
            return;
          }
          const color = Presets.SUBJECT_COLORS[this.state.subjects.length % Presets.SUBJECT_COLORS.length].hex;
          const newSub = { id: Utils.uid('sub'), name: newName, color, code: '' };
          this.state.subjects.push(newSub);
          subjectId = newSub.id;
        }

        if (!date || !time) {
          errBox.textContent = 'Please select both date and time.';
          errBox.classList.remove('hidden');
          return;
        }

        if (editing) {
          editing.subjectId = subjectId;
          editing.date = date;
          editing.time = time;
          editing.details = details;
          Utils.showToast('Examination updated.', 'success');
        } else {
          this.state.exams.push({
            id: Utils.uid('ex'),
            subjectId,
            date,
            time,
            details
          });
          Utils.showToast('Examination added.', 'success');
        }

        this.state.isDemoData = false;
        this.closeModal();
        this.commit(true);
      });
    },

    openSubjectModal(subjectId = null) {
      const editing = subjectId ? this.state.subjects.find((s) => s.id === subjectId) : null;
      let selectedColor = editing
        ? editing.color
        : Presets.SUBJECT_COLORS[this.state.subjects.length % Presets.SUBJECT_COLORS.length].hex;

      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${editing ? 'Edit Subject' : 'Add Subject'}</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form id="subject-form">
          <div class="modal-body form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="sub-name">Subject Name</label>
                <input id="sub-name" type="text" required placeholder="e.g., Physics" value="${editing ? Utils.escapeHtml(editing.name) : ''}" />
              </div>
              <div class="field">
                <label for="sub-code">Subject Code (Optional)</label>
                <input id="sub-code" type="text" placeholder="e.g., 042" value="${editing ? Utils.escapeHtml(editing.code || '') : ''}" />
              </div>
            </div>
            <div class="field">
              <label>Accent Color</label>
              <div class="color-swatches" id="sub-swatches">
                ${Presets.SUBJECT_COLORS.map((c) => `
                  <button type="button" class="swatch-btn ${c.hex === selectedColor ? 'selected' : ''}"
                    data-swatch="${c.hex}" style="background:${c.hex};" title="${c.name}"></button>
                `).join('')}
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">${editing ? 'Save Subject' : 'Create Subject'}</button>
          </div>
        </form>
      `);

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.querySelectorAll('[data-swatch]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedColor = btn.dataset.swatch;
          document.querySelectorAll('[data-swatch]').forEach((s) => s.classList.toggle('selected', s === btn));
        });
      });

      document.getElementById('subject-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('sub-name').value.trim();
        const code = document.getElementById('sub-code').value.trim();
        if (!name) return;

        if (editing) {
          editing.name = name;
          editing.code = code;
          editing.color = selectedColor;
          Utils.showToast(`Updated "${name}".`, 'success');
        } else {
          this.state.subjects.push({
            id: Utils.uid('sub'),
            name,
            code,
            color: selectedColor
          });
          Utils.showToast(`Added subject "${name}".`, 'success');
        }
        this.state.isDemoData = false;
        this.closeModal();
        this.commit(true);
      });
    },

    openChapterModal(chapterId = null, preselectedSubjectId = null) {
      if (this.state.subjects.length === 0) {
        Utils.showToast('Create a subject first before adding chapters.', 'warning');
        this.openSubjectModal();
        return;
      }

      const editing = chapterId ? this.state.chapters.find((c) => c.id === chapterId) : null;
      const defaultTarget = Utils.addDays(Utils.getTodayStr(), 5);
      const selectedSub = editing ? editing.subjectId : (preselectedSubjectId || this.state.subjects[0].id);

      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${editing ? 'Edit Chapter' : 'Add Chapter / Topic'}</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form id="chapter-form">
          <div class="modal-body form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="ch-subject">Subject</label>
                <select id="ch-subject" required>
                  ${this.state.subjects.map((s) => `
                    <option value="${s.id}" ${s.id === selectedSub ? 'selected' : ''}>${Utils.escapeHtml(s.name)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="field">
                <label for="ch-difficulty">Difficulty Level</label>
                <select id="ch-difficulty">
                  <option value="easy" ${editing && editing.difficulty === 'easy' ? 'selected' : ''}>Easy</option>
                  <option value="medium" ${!editing || !editing.difficulty || editing.difficulty === 'medium' ? 'selected' : ''}>Medium</option>
                  <option value="hard" ${editing && editing.difficulty === 'hard' ? 'selected' : ''}>Hard</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="ch-title">Chapter / Topic Name</label>
              <input id="ch-title" type="text" required placeholder="e.g., Wave Optics & Interference" value="${editing ? Utils.escapeHtml(editing.title) : ''}" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="ch-target">Target Completion Date</label>
                <input id="ch-target" type="date" value="${editing ? (editing.targetDate || '') : defaultTarget}" />
              </div>
              <div class="field">
                <label for="ch-mins">Estimated Study Duration (Minutes)</label>
                <input id="ch-mins" type="number" min="15" max="600" step="15" required value="${editing ? editing.estimatedMinutes : 60}" />
              </div>
            </div>
            <div class="field">
              <label for="ch-notes">Study Notes (Optional)</label>
              <textarea id="ch-notes" rows="2" placeholder="Key formulas, textbook pages, or past paper focus...">${editing ? Utils.escapeHtml(editing.notes || '') : ''}</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">${editing ? 'Save Chapter' : 'Add Chapter'}</button>
          </div>
        </form>
      `);

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.getElementById('chapter-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const subjectId = document.getElementById('ch-subject').value;
        const difficulty = document.getElementById('ch-difficulty').value || 'medium';
        const title = document.getElementById('ch-title').value.trim();
        const targetDate = document.getElementById('ch-target').value;
        const estimatedMinutes = Math.max(15, parseInt(document.getElementById('ch-mins').value, 10) || 60);
        const notes = document.getElementById('ch-notes').value.trim();

        if (!title) return;

        if (editing) {
          editing.subjectId = subjectId;
          editing.difficulty = difficulty;
          editing.title = title;
          editing.targetDate = targetDate;
          editing.estimatedMinutes = estimatedMinutes;
          editing.notes = notes;
          Utils.showToast('Chapter updated.', 'success');
        } else {
          this.state.chapters.push({
            id: Utils.uid('ch'),
            subjectId,
            difficulty,
            title,
            targetDate,
            estimatedMinutes,
            completed: false,
            revised: false,
            completedAt: null,
            notes
          });
          Utils.showToast(`Added "${title}".`, 'success');
        }
        this.state.isDemoData = false;
        this.closeModal();
        this.commit(true);
      });
    },

    openEventModal(eventId = null, defaultDateOverride = null) {
      const editing = eventId ? this.state.events.find((e) => e.id === eventId) : null;
      const defaultDate = defaultDateOverride || Utils.addDays(Utils.getTodayStr(), 7);

      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${editing ? 'Edit Important Date' : 'Add Important Date / Event'}</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form id="event-form">
          <div class="modal-body form-grid">
            <div class="field">
              <label for="ev-title">Event Title</label>
              <input id="ev-title" type="text" required placeholder="e.g., Physics Practical Examination" value="${editing ? Utils.escapeHtml(editing.title) : ''}" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="ev-cat">Category</label>
                <select id="ev-cat">
                  ${Object.values(Presets.EVENT_CATEGORIES).map((c) => `
                    <option value="${c.id}" ${editing && editing.category === c.id ? 'selected' : ''}>${Utils.escapeHtml(c.label)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="field">
                <label for="ev-sub">Related Subject (Optional)</label>
                <select id="ev-sub">
                  <option value="">General / All Subjects</option>
                  ${this.state.subjects.map((s) => `
                    <option value="${s.id}" ${editing && editing.subjectId === s.id ? 'selected' : ''}>${Utils.escapeHtml(s.name)}</option>
                  `).join('')}
                </select>
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="ev-date">Date</label>
                <input id="ev-date" type="date" required value="${editing ? editing.date : defaultDate}" />
              </div>
              <div class="field">
                <label for="ev-time">Time (Optional)</label>
                <input id="ev-time" type="time" value="${editing ? (editing.time || '') : ''}" />
              </div>
            </div>
            <div class="field">
              <label for="ev-notes">Notes (Optional)</label>
              <textarea id="ev-notes" rows="2" placeholder="Documents to carry, reporting time, center instructions...">${editing ? Utils.escapeHtml(editing.notes || '') : ''}</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">${editing ? 'Save Event' : 'Add Event'}</button>
          </div>
        </form>
      `);

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.getElementById('event-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('ev-title').value.trim();
        const category = document.getElementById('ev-cat').value;
        const subjectId = document.getElementById('ev-sub').value;
        const date = document.getElementById('ev-date').value;
        const time = document.getElementById('ev-time').value;
        const notes = document.getElementById('ev-notes').value.trim();

        if (!title || !date) return;

        if (editing) {
          editing.title = title;
          editing.category = category;
          editing.subjectId = subjectId;
          editing.date = date;
          editing.time = time;
          editing.notes = notes;
          Utils.showToast('Event updated.', 'success');
        } else {
          this.state.events.push({
            id: Utils.uid('ev'),
            title,
            category,
            subjectId,
            date,
            time,
            notes
          });
          Utils.showToast('Event added.', 'success');
        }
        this.state.isDemoData = false;
        this.closeModal();
        this.commit(true);
      });
    },

    openPresetModal() {
      const presets = Presets.getBoardPresets();
      this.openModal(`
        <div class="modal-header">
          <div>
            <h3 class="modal-title">Board Timetable Presets</h3>
            <p style="margin:2px 0 0; font-size:12px; color:var(--text-muted);">Clearly labeled sample schedules — fully editable after import</p>
          </div>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body">
          ${presets.map((p) => `
            <div class="preset-card">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                <strong>${Utils.escapeHtml(p.name)}</strong>
                <span class="badge badge-medium">${p.exams.length} Exams</span>
              </div>
              <p style="margin:0; font-size:12.5px; color:var(--text-secondary);">${Utils.escapeHtml(p.description)}</p>
              <div style="display:flex; gap:8px; margin-top:6px; flex-wrap:wrap;">
                <button class="btn btn-primary btn-xs" data-apply-preset="${p.id}" data-mode="replace">Replace Exam Schedule</button>
                <button class="btn btn-secondary btn-xs" data-apply-preset="${p.id}" data-mode="merge">Add to Existing Exams</button>
              </div>
            </div>
          `).join('')}
        </div>
      `, { wide: true });

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.querySelectorAll('[data-apply-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = presets.find((x) => x.id === btn.dataset.applyPreset);
          if (!preset) return;
          const mode = btn.dataset.mode;

          if (mode === 'replace') {
            this.state.exams = [];
          }

          preset.exams.forEach((pex) => {
            let sub = this.state.subjects.find((s) => s.name.toLowerCase() === pex.subjectName.toLowerCase());
            if (!sub) {
              sub = { id: Utils.uid('sub'), name: pex.subjectName, color: pex.color, code: '' };
              this.state.subjects.push(sub);
            }
            this.state.exams.push({
              id: Utils.uid('ex'),
              subjectId: sub.id,
              date: pex.date,
              time: pex.time,
              details: pex.details
            });
          });

          this.state.isDemoData = false;
          this.closeModal();
          this.commit(true);
          Utils.showToast(`Loaded "${preset.name}" (${mode}). Edit dates anytime!`, 'success');
        });
      });
    },

    openReadinessModal(subjectId) {
      const metrics = Engine.getSubjectMetrics(this.state);
      const m = metrics.find((x) => x.subject.id === subjectId);
      if (!m) return;
      const b = m.readiness.breakdown;

      this.openModal(`
        <div class="modal-header">
          <div style="display:flex; align-items:center; gap:9px;">
            <span class="subject-dot" style="background:${m.subject.color}; width:11px; height:11px;"></span>
            <h3 class="modal-title">${Utils.escapeHtml(m.subject.name)} — Readiness Breakdown</h3>
          </div>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body form-grid">
          <div style="display:flex; align-items:center; justify-content:space-between; padding:14px; border-radius:12px; background:rgba(7,11,20,0.6); border:1px solid var(--border-subtle);">
            <div>
              <div style="font-size:12px; color:var(--text-muted);">Calculated Preparation Indicator</div>
              <div style="font-size:28px; font-weight:700;">${m.readiness.score} <span style="font-size:14px; color:var(--text-muted);">/ 100</span></div>
            </div>
            <span class="badge badge-${m.readiness.statusClass}" style="font-size:13px; padding:6px 12px;">${m.readiness.status}</span>
          </div>

          <div class="preset-card" style="margin:0;">
            <div style="display:flex; justify-content:space-between;">
              <span>1. Syllabus Completion (Max 55 pts)</span>
              <strong>${b.syllabusPts} / 55</strong>
            </div>
            <span style="font-size:12px; color:var(--text-muted);">${m.completedChapters} of ${m.totalChapters} chapters completed (${m.completionPercent}%)</span>
          </div>

          <div class="preset-card" style="margin:0;">
            <div style="display:flex; justify-content:space-between;">
              <span>2. Deadline Adherence (Max 25 pts)</span>
              <strong>${b.deadlinePts} / 25</strong>
            </div>
            <span style="font-size:12px; color:var(--text-muted);">${m.overdueChapters} chapter(s) currently past target date</span>
          </div>

          <div class="preset-card" style="margin:0;">
            <div style="display:flex; justify-content:space-between;">
              <span>3. Schedule Pacing vs Exam Proximity (Max 20 pts)</span>
              <strong>${b.pacingPts} / 20</strong>
            </div>
            <span style="font-size:12px; color:var(--text-muted);">${Utils.escapeHtml(m.readiness.pacingNote)}</span>
          </div>

          <p style="margin:0; font-size:11.5px; color:var(--text-muted);">
            Note: Readiness Score is a transparent rule-based formula (not an AI prediction). Thresholds: 75+ On Track, 45–74 Needs Attention, &lt;45 At Risk.
          </p>
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary btn-sm" data-close-modal>Got It</button>
        </div>
      `);
      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
    },

    /* ========================================================================
       FOCUS STUDY TIMER (Good-To-Have Bonus Linked to Today's Planner)
       ======================================================================== */
    startFocusForChapter(chapterId) {
      const ch = this.state.chapters.find((c) => c.id === chapterId);
      if (!ch) return;
      const sub = this.state.subjects.find((s) => s.id === ch.subjectId);
      const mins = Math.min(60, Math.max(15, Number(ch.estimatedMinutes) || 25));

      if (this.focusTimer.intervalId) clearInterval(this.focusTimer.intervalId);
      this.focusTimer = {
        active: true,
        running: true,
        chapterId: ch.id,
        chapterTitle: ch.title,
        subjectName: sub ? sub.name : 'Study Session',
        remainingSeconds: mins * 60,
        totalSeconds: mins * 60,
        intervalId: null
      };

      this.runFocusTicker();
      this.openFocusModal();
    },

    runFocusTicker() {
      if (this.focusTimer.intervalId) clearInterval(this.focusTimer.intervalId);
      this.syncFocusPill();
      this.focusTimer.intervalId = setInterval(() => {
        if (!this.focusTimer.running) return;
        if (this.focusTimer.remainingSeconds > 0) {
          this.focusTimer.remainingSeconds -= 1;
          this.syncFocusPill();
          const disp = document.getElementById('focus-modal-clock');
          if (disp) disp.textContent = this.formatClock(this.focusTimer.remainingSeconds);
        } else {
          this.focusTimer.running = false;
          clearInterval(this.focusTimer.intervalId);
          Audio.stop();
          Audio.playChime();
          this.logStudyMinutes(Math.round(this.focusTimer.totalSeconds / 60), '', `Focus: ${this.focusTimer.chapterTitle}`);
          this.commit(false);
          this.syncFocusPill();
          Utils.showToast(`Focus session complete for "${this.focusTimer.chapterTitle}"! Logged to study time.`, 'success', 5000);
        }
      }, 1000);
    },

    formatClock(secs) {
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      return `${Utils.pad(m)}:${Utils.pad(s)}`;
    },

    syncFocusPill() {
      const pill = document.getElementById('focus-pill-btn');
      const timeEl = document.getElementById('focus-pill-time');
      if (!pill || !timeEl) return;
      pill.classList.toggle('hidden', !this.focusTimer.active);
      timeEl.textContent = this.formatClock(this.focusTimer.remainingSeconds);
    },

    openFocusModal() {
      const ft = this.focusTimer;
      this.openModal(`
        <div class="modal-header">
          <div>
            <h3 class="modal-title">Focus Study Timer</h3>
            <p style="margin:2px 0 0; font-size:12px; color:var(--text-muted);">${Utils.escapeHtml(ft.subjectName)}</p>
          </div>
          <button class="icon-btn" data-close-modal aria-label="Minimize">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body" style="text-align:center;">
          <div style="font-size:14px; font-weight:600; margin-bottom:14px;">${Utils.escapeHtml(ft.chapterTitle)}</div>
          <div id="focus-modal-clock" class="mono" style="font-size:52px; font-weight:700; letter-spacing:0.03em; margin:10px 0 20px;">
            ${this.formatClock(ft.remainingSeconds)}
          </div>
          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap; margin-bottom:18px;">
            <button class="btn btn-primary btn-sm" id="ft-toggle-btn">${ft.running ? 'Pause' : 'Resume'}</button>
            <button class="btn btn-secondary btn-sm" id="ft-25-btn">Reset 25m</button>
            <button class="btn btn-secondary btn-sm" id="ft-complete-btn">Mark Chapter Completed</button>
          </div>
          <div class="preset-card" style="text-align:left; margin:0;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:12.5px;">Ambient Focus Soundscape (Offline Web Audio)</strong>
              <span class="badge badge-normal" id="ft-audio-badge">${Audio.activeMode === 'off' ? 'Muted' : Audio.activeMode}</span>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">
              ${[
                { id: 'off', label: 'Off' },
                { id: 'rain', label: 'Soft Rain' },
                { id: 'brown', label: 'Brown Noise' },
                { id: 'binaural', label: 'Binaural Focus' }
              ].map((s) => `
                <button type="button" class="btn ${Audio.activeMode === s.id ? 'btn-primary' : 'btn-ghost'} btn-xs" data-sound-mode="${s.id}">${s.label}</button>
              `).join('')}
            </div>
            <div style="display:flex; align-items:center; gap:10px; margin-top:6px;">
              <span style="font-size:11.5px; color:var(--text-muted);">Volume</span>
              <input id="ft-volume-range" class="sim-slider" type="range" min="0.05" max="0.8" step="0.05" value="${Audio.volume}" />
            </div>
          </div>
        </div>
        <div class="modal-footer" style="justify-content:space-between;">
          <button class="btn btn-danger btn-xs" id="ft-stop-btn">Stop Timer</button>
          <button class="btn btn-ghost btn-xs" data-close-modal>Minimize to Topbar</button>
        </div>
      `);

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.querySelectorAll('[data-sound-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = Audio.start(btn.dataset.soundMode);
          document.querySelectorAll('[data-sound-mode]').forEach((b) => {
            b.className = `btn ${b.dataset.soundMode === mode ? 'btn-primary' : 'btn-ghost'} btn-xs`;
          });
          const badge = document.getElementById('ft-audio-badge');
          if (badge) badge.textContent = mode === 'off' ? 'Muted' : mode;
        });
      });
      const volSlider = document.getElementById('ft-volume-range');
      if (volSlider) volSlider.addEventListener('input', (e) => Audio.setVolume(e.target.value));
      document.getElementById('ft-toggle-btn').addEventListener('click', (e) => {
        this.focusTimer.running = !this.focusTimer.running;
        e.target.textContent = this.focusTimer.running ? 'Pause' : 'Resume';
      });
      document.getElementById('ft-25-btn').addEventListener('click', () => {
        this.focusTimer.remainingSeconds = 25 * 60;
        document.getElementById('focus-modal-clock').textContent = this.formatClock(this.focusTimer.remainingSeconds);
        this.syncFocusPill();
      });
      document.getElementById('ft-complete-btn').addEventListener('click', () => {
        const ch = this.state.chapters.find((c) => c.id === this.focusTimer.chapterId);
        if (ch && !ch.completed) {
          this.toggleChapterCompletion(ch.id);
        }
        clearInterval(this.focusTimer.intervalId);
        Audio.stop();
        this.focusTimer.active = false;
        this.syncFocusPill();
        this.closeModal();
      });
      document.getElementById('ft-stop-btn').addEventListener('click', () => {
        clearInterval(this.focusTimer.intervalId);
        Audio.stop();
        this.focusTimer.active = false;
        this.focusTimer.running = false;
        this.syncFocusPill();
        this.closeModal();
      });
    },

    /* ========================================================================
       ADDITIONAL MODALS: Exam Checklist, Mock Test, Log Study Time, Quick Jump
       ======================================================================== */
    openExamChecklistModal(examId) {
      const ex = this.state.exams.find((e) => e.id === examId);
      if (!ex) return;
      const sub = this.state.subjects.find((s) => s.id === ex.subjectId);
      if (!this.state.examChecklists || typeof this.state.examChecklists !== 'object') {
        this.state.examChecklists = {};
      }
      if (!this.state.examChecklists[examId]) {
        this.state.examChecklists[examId] = {
          admitCard: false,
          syllabusRevised: false,
          mockPapersDone: false,
          formulaSheet: false,
          stationeryReady: false
        };
      }

      const items = [
        { key: 'syllabusRevised', label: 'Full syllabus & NCERT/core chapters revised' },
        { key: 'mockPapersDone', label: 'At least 2 timed sample / previous-year papers solved' },
        { key: 'formulaSheet', label: 'Formula sheet / key definitions reviewed' },
        { key: 'admitCard', label: 'Admit card & school ID verified' },
        { key: 'stationeryReady', label: 'Transparent pouch, pens & geometry kit packed' }
      ];

      const renderInner = () => {
        const cl = this.state.examChecklists[examId];
        const doneCount = items.filter((it) => cl[it.key]).length;
        return `
          <div class="modal-header">
            <div>
              <h3 class="modal-title">${Utils.escapeHtml(sub ? sub.name : 'Exam')} — Prep Checklist</h3>
              <p style="margin:2px 0 0; font-size:12px; color:var(--text-muted);">${Utils.formatDate(ex.date)} • ${doneCount}/${items.length} ready</p>
            </div>
            <button class="icon-btn" data-close-modal aria-label="Close">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <div class="modal-body form-grid">
            ${items.map((it) => `
              <label class="checklist-item ${cl[it.key] ? 'checked' : ''}">
                <input type="checkbox" data-cl-key="${it.key}" ${cl[it.key] ? 'checked' : ''} />
                <span style="font-size:13.5px;">${Utils.escapeHtml(it.label)}</span>
              </label>
            `).join('')}
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary btn-sm" data-close-modal>Done</button>
          </div>
        `;
      };

      this.openModal(renderInner());
      const bindCL = () => {
        document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
        document.querySelectorAll('[data-cl-key]').forEach((chk) => {
          chk.addEventListener('change', (e) => {
            this.state.examChecklists[examId][chk.dataset.clKey] = e.target.checked;
            this.commit(true);
            this.openModal(renderInner());
            bindCL();
          });
        });
      };
      bindCL();
    },

    openMockTestModal(mockId = null) {
      if (this.state.subjects.length === 0) {
        Utils.showToast('Add a subject first before logging mock scores.', 'warning');
        this.openSubjectModal();
        return;
      }
      if (!Array.isArray(this.state.mockTests)) this.state.mockTests = [];
      const editing = mockId ? this.state.mockTests.find((m) => m.id === mockId) : null;
      const todayStr = Utils.getTodayStr();

      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${editing ? 'Edit Mock Score' : 'Log Mock / Sample Paper Score'}</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form id="mock-form">
          <div class="modal-body form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="mk-sub">Subject</label>
                <select id="mk-sub" required>
                  ${this.state.subjects.map((s) => `
                    <option value="${s.id}" ${editing && editing.subjectId === s.id ? 'selected' : ''}>${Utils.escapeHtml(s.name)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="field">
                <label for="mk-date">Test Date</label>
                <input id="mk-date" type="date" required value="${editing ? editing.date : todayStr}" />
              </div>
            </div>
            <div class="field">
              <label for="mk-title">Paper / Test Title</label>
              <input id="mk-title" type="text" required placeholder="e.g., CBSE Sample Paper Set 2" value="${editing ? Utils.escapeHtml(editing.title) : ''}" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="mk-score">Score Obtained</label>
                <input id="mk-score" type="number" min="0" max="500" step="0.5" required value="${editing ? editing.score : 60}" />
              </div>
              <div class="field">
                <label for="mk-max">Maximum Marks</label>
                <input id="mk-max" type="number" min="1" max="500" step="1" required value="${editing ? editing.maxScore : 80}" />
              </div>
            </div>
            <div class="field">
              <label for="mk-notes">Key Takeaway / Mistakes to Fix (Optional)</label>
              <textarea id="mk-notes" rows="2" placeholder="e.g., Review organic conversions & time management...">${editing ? Utils.escapeHtml(editing.notes || '') : ''}</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">${editing ? 'Save Score' : 'Save Mock Score'}</button>
          </div>
        </form>
      `);

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.getElementById('mock-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const subjectId = document.getElementById('mk-sub').value;
        const date = document.getElementById('mk-date').value;
        const title = document.getElementById('mk-title').value.trim();
        const score = parseFloat(document.getElementById('mk-score').value);
        const maxScore = parseFloat(document.getElementById('mk-max').value);
        const notes = document.getElementById('mk-notes').value.trim();

        if (!title || !date || Number.isNaN(score) || Number.isNaN(maxScore) || maxScore <= 0 || score > maxScore) {
          Utils.showToast('Please enter a valid score (obtained <= maximum marks).', 'error');
          return;
        }

        if (editing) {
          editing.subjectId = subjectId;
          editing.date = date;
          editing.title = title;
          editing.score = score;
          editing.maxScore = maxScore;
          editing.notes = notes;
          Utils.showToast('Mock score updated.', 'success');
        } else {
          this.state.mockTests.push({
            id: Utils.uid('mk'),
            subjectId,
            date,
            title,
            score,
            maxScore,
            notes
          });
          Utils.showToast('Mock score logged!', 'success');
        }
        this.state.isDemoData = false;
        this.closeModal();
        this.commit(true);
      });
    },

    openLogStudyModal() {
      const todayStr = Utils.getTodayStr();
      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">Log Study Session</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form id="study-log-form">
          <div class="modal-body form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="sl-mins">Duration (Minutes)</label>
                <input id="sl-mins" type="number" min="10" max="720" step="5" required value="45" />
              </div>
              <div class="field">
                <label for="sl-date">Date</label>
                <input id="sl-date" type="date" required value="${todayStr}" />
              </div>
            </div>
            <div class="field">
              <label for="sl-sub">Subject (Optional)</label>
              <select id="sl-sub">
                <option value="">General Revision</option>
                ${this.state.subjects.map((s) => `<option value="${s.id}">${Utils.escapeHtml(s.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="sl-label">What did you study?</label>
              <input id="sl-label" type="text" placeholder="e.g., Solved 15 past paper numericals" />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">Log Session</button>
          </div>
        </form>
      `);

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.getElementById('study-log-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const minutes = parseInt(document.getElementById('sl-mins').value, 10) || 45;
        const date = document.getElementById('sl-date').value || todayStr;
        const subjectId = document.getElementById('sl-sub').value;
        const label = document.getElementById('sl-label').value.trim() || 'Study session';
        if (!Array.isArray(this.state.studyLogs)) this.state.studyLogs = [];
        this.state.studyLogs.push({ date, minutes, subjectId, label });
        this.closeModal();
        this.commit(true);
        Utils.showToast(`Logged ${Utils.formatDuration(minutes)} of study!`, 'success');
      });
    },

    deleteFlashcard(cardId) {
      const fc = (this.state.flashcards || []).find((f) => f.id === cardId);
      if (!fc) return;
      this.confirmAction({
        title: 'Delete Flashcard?',
        message: `Remove "${fc.front}" from your formula vault?`,
        confirmText: 'Delete Card',
        danger: true,
        onConfirm: () => {
          this.state.flashcards = this.state.flashcards.filter((f) => f.id !== cardId);
          this.commit(true);
          Utils.showToast('Flashcard deleted.', 'info');
        }
      });
    },

    openFlashcardModal(cardId = null) {
      if (!Array.isArray(this.state.flashcards)) this.state.flashcards = [];
      const editing = cardId ? this.state.flashcards.find((f) => f.id === cardId) : null;
      const selectedSub = editing ? editing.subjectId : (this.state.subjects[0] ? this.state.subjects[0].id : '');

      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${editing ? 'Edit Flashcard' : 'Add Formula / Revision Flashcard'}</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form id="flashcard-form">
          <div class="modal-body form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="fc-sub">Subject</label>
                <select id="fc-sub">
                  <option value="">General</option>
                  ${this.state.subjects.map((s) => `
                    <option value="${s.id}" ${selectedSub === s.id ? 'selected' : ''}>${Utils.escapeHtml(s.name)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="field">
                <label for="fc-status">Confidence</label>
                <select id="fc-status">
                  <option value="review" ${!editing || editing.status === 'review' ? 'selected' : ''}>Needs Review</option>
                  <option value="confident" ${editing && editing.status === 'confident' ? 'selected' : ''}>Confident</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="fc-front">Front (Question / Concept / Law Name)</label>
              <input id="fc-front" type="text" required placeholder="e.g., Snell's Law of Refraction" value="${editing ? Utils.escapeHtml(editing.front) : ''}" />
            </div>
            <div class="field">
              <label for="fc-back">Back (Formula / Equation / Key Answer)</label>
              <textarea id="fc-back" rows="3" required placeholder="e.g., n₁ sin(i) = n₂ sin(r)">${editing ? Utils.escapeHtml(editing.back) : ''}</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">${editing ? 'Save Flashcard' : 'Add Flashcard'}</button>
          </div>
        </form>
      `);

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.getElementById('flashcard-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const subjectId = document.getElementById('fc-sub').value;
        const status = document.getElementById('fc-status').value;
        const front = document.getElementById('fc-front').value.trim();
        const back = document.getElementById('fc-back').value.trim();
        if (!front || !back) return;

        if (editing) {
          editing.subjectId = subjectId;
          editing.status = status;
          editing.front = front;
          editing.back = back;
          Utils.showToast('Flashcard updated.', 'success');
        } else {
          this.state.flashcards.push({ id: Utils.uid('fc'), subjectId, status, front, back });
          Utils.showToast('Flashcard added to vault!', 'success');
        }
        this.state.isDemoData = false;
        this.closeModal();
        this.commit(true);
      });
    },

    openQuickJumpModal() {
      const subjectMap = Engine.getSubjectMap(this.state);
      const entries = [
        ...Object.entries(VIEW_META).map(([id, m]) => ({
          type: 'View',
          title: m.title,
          sub: m.subtitle,
          view: id
        })),
        ...this.state.subjects.map((s) => ({
          type: 'Subject',
          title: s.name,
          sub: s.code ? `Code ${s.code}` : 'Subject Tracker',
          view: 'subjects',
          query: s.name
        })),
        ...this.state.chapters.map((c) => ({
          type: 'Chapter',
          title: c.title,
          sub: `${(subjectMap.get(c.subjectId) || {}).name || 'Subject'} • ${c.completed ? 'Completed' : 'Pending'}`,
          view: 'subjects',
          query: c.title
        })),
        ...this.state.exams.map((ex) => ({
          type: 'Exam',
          title: `${(subjectMap.get(ex.subjectId) || {}).name || 'Exam'} Examination`,
          sub: `${Utils.formatDate(ex.date)} • ${Utils.formatTime(ex.time)}`,
          view: 'exams'
        })),
        ...this.state.events.map((ev) => ({
          type: 'Event',
          title: ev.title,
          sub: Utils.formatDate(ev.date),
          view: 'events'
        })),
        ...(this.state.flashcards || []).map((fc) => ({
          type: 'Flashcard',
          title: fc.front,
          sub: fc.back,
          view: 'vault'
        }))
      ];

      this.openModal(`
        <div class="modal-header">
          <h3 class="modal-title">Quick Jump</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <input id="qj-input" class="search-input" style="padding-left:12px;" type="search" placeholder="Type to jump to any view, subject, chapter, exam, or event..." autofocus />
          <div id="qj-list" class="quick-jump-list"></div>
        </div>
      `);

      const inputEl = document.getElementById('qj-input');
      const listEl = document.getElementById('qj-list');

      const renderList = (query = '') => {
        const q = query.trim().toLowerCase();
        const matches = entries
          .filter((en) => !q || en.title.toLowerCase().includes(q) || en.sub.toLowerCase().includes(q) || en.type.toLowerCase().includes(q))
          .slice(0, 12);

        listEl.innerHTML = matches.length
          ? matches
              .map(
                (m, idx) => `
              <button type="button" class="quick-jump-item" data-qj-idx="${idx}">
                <div>
                  <div style="font-weight:600; font-size:13px;">${Utils.escapeHtml(m.title)}</div>
                  <div style="font-size:11.5px; color:var(--text-muted);">${Utils.escapeHtml(m.sub)}</div>
                </div>
                <span class="badge badge-normal">${m.type}</span>
              </button>
            `
              )
              .join('')
          : `<p style="color:var(--text-muted); font-size:13px; margin:8px 0;">No matching items found.</p>`;

        listEl.querySelectorAll('[data-qj-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const item = matches[Number(btn.dataset.qjIdx)];
            if (!item) return;
            if (item.query) this.filters.subjectsQuery = item.query;
            else if (item.view === 'subjects') this.filters.subjectsQuery = '';
            this.closeModal();
            this.navigate(item.view);
          });
        });
      };

      renderList('');
      inputEl.focus();
      inputEl.addEventListener('input', (e) => renderList(e.target.value));
      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
    },

    openThemeStudioModal() {
      const current = (this.state.settings && this.state.settings.theme) || 'aurora';
      this.openModal(`
        <div class="modal-header">
          <div>
            <h3 class="modal-title">Theme Studio</h3>
            <p style="margin:2px 0 0; font-size:12px; color:var(--text-muted);">Choose a visual theme — updates immediately &amp; saves automatically</p>
          </div>
          <button class="icon-btn" data-close-modal aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="theme-studio-grid">
            ${THEMES.map((t) => `
              <button type="button" class="theme-card-btn ${current === t.id ? 'active' : ''}" data-pick-theme="${t.id}">
                <span class="theme-swatch-dual" style="background:${t.swatch};"></span>
                <div>
                  <div style="font-weight:700; font-size:13.5px;">${t.label}</div>
                  <div style="font-size:11.5px; color:var(--text-muted);">${t.desc}</div>
                </div>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary btn-sm" data-close-modal>Done</button>
        </div>
      `);

      document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal()));
      document.querySelectorAll('[data-pick-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.pickTheme;
          this.applyTheme(id, true);
          this.commit(true);
          document.querySelectorAll('[data-pick-theme]').forEach((b) => b.classList.toggle('active', b === btn));
          const picked = THEMES.find((t) => t.id === id);
          Utils.showToast(`Theme switched to ${picked ? picked.label : id}`, 'success');
        });
      });
    }
  };

  document.addEventListener('DOMContentLoaded', () => App.init());
  global.ExamFlow.App = App;
})(window);
