// StuHelper interaction polish and shared study summaries.
(() => {
  const $ = (id) => document.getElementById(id),
    get = (k, d) => {
      try {
        return JSON.parse(localStorage.getItem('dh_' + k)) ?? d;
      } catch {
        return d;
      }
    },
    set = (k, v) => localStorage.setItem('dh_' + k, JSON.stringify(v)),
    esc = (s) =>
      String(s ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  document.addEventListener('DOMContentLoaded', () => {
    // Remove obsolete placeholder marks; the sidebar now uses a compact, high-contrast brand lockup.
    document.querySelectorAll('.profile,.logo-icon,.brand-initial').forEach((n) => n.remove());
    // Workspace data is rendered from the same local records as the other sections.
    if ($('workspaceTasks')) {
      let todos = [...get('todos', []), ...get('studyTasks', [])],
        assign = get('assignments', []),
        lib = get('library', []),
        chap = get('syllabus', []),
        notes = get('notes', ''),
        mins = get('focusMinutes', 0);
      $('workspaceTasks').textContent = todos.filter((x) => !x.done).length;
      $('workspaceResources').textContent = lib.length;
      let done = chap.filter((x) => x.done).length;
      $('workspaceSyllabus').textContent = (chap.length ? Math.round((done / chap.length) * 100) : 0) + '%';
      $('workspaceFocus').textContent = mins + ' min';
      const noteText = (() => {
        const box = document.createElement('div');
        box.innerHTML = notes;
        return box.textContent || '';
      })();
      {
        const sv = get('savedNotes', [])
            .slice()
            .sort(
              (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updated).localeCompare(String(a.updated)),
            )
            .slice(0, 3),
          pv = (h) => {
            const d = document.createElement('div');
            d.innerHTML = h || '';
            return (d.textContent || '').trim().slice(0, 110);
          };
        $('workspaceNotePreview').innerHTML = sv.length
          ? sv
              .map(
                (n) =>
                  `<div class="upcoming-item"><strong>${n.pinned ? '📌 ' : ''}${esc(n.title)}</strong><small>${esc(pv(n.html) || '(empty note)')}</small></div>`,
              )
              .join('') + '<a class="resource-open" href="productivity.html">Open all notes ↗</a>'
          : noteText.trim()
            ? esc(noteText.slice(0, 300)) + (noteText.length > 300 ? '…' : '')
            : 'No notes yet. Capture ideas in your Productivity scratchpad.';
      }
      let upcoming = assign
        .filter((x) => !x.done && x.due)
        .sort((a, b) => a.due.localeCompare(b.due))
        .slice(0, 4);
      $('workspaceDuePreview').innerHTML = upcoming.length
        ? upcoming
            .map(
              (x) =>
                `<div class="upcoming-item"><strong>${esc(x.title)}</strong><small>${esc(x.subject || 'General')} · ${new Date(x.due + 'T00:00:00').toLocaleDateString()}</small></div>`,
            )
            .join('')
        : '<div class="empty-state">No upcoming deadlines. Add one in Assignments.</div>';
      let recent = lib
        .slice()
        .sort((a, b) => new Date(b.created || 0) - new Date(a.created || 0))
        .slice(0, 4);
      $('workspaceLibraryPreview').innerHTML = recent.length
        ? recent
            .map(
              (x) =>
                `<div class="upcoming-item"><strong>${esc(x.title)}</strong><small>${esc(x.type || 'Resource')} · ${esc(x.subject || 'General')}</small></div>`,
            )
            .join('')
        : '<div class="empty-state">Your library is ready for its first resource.</div>';
      let week = $('workspaceWeek');
      if (week) {
        let today = new Date(),
          day = (today.getDay() + 6) % 7,
          labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
        week.innerHTML = labels
          .map(
            (d, i) =>
              `<div class="week-day ${i === day ? 'today' : ''}"><span>${d}</span><b>${i === day ? today.getDate() : new Date(today.getFullYear(), today.getMonth(), today.getDate() - day + i).getDate()}</b><small>${i === day ? 'Today' : ''}</small></div>`,
          )
          .join('');
      }
      let target = Number(get('studyPrefs', {}).weeklyGoal) || 300;
      $('workspaceWeeklyGoal').textContent = `${mins} / ${target} min`;
      $('workspaceWeeklyBar').style.width = Math.min(100, (mins / target) * 100) + '%';
      let hour = new Date().getHours();
      $('workspaceGreeting').textContent =
        hour < 12
          ? 'Good morning. Ready to make progress?'
          : hour < 17
            ? 'Good afternoon. Keep your momentum going.'
            : 'Good evening. Finish the day with one small win.';
    }
    // Library resource handling: safe file attachment, own submissions stay pending only.
    // Syllabus breakdown by subject and searchable chapter cards.
    if ($('syllabusGroups')) {
      let chapters = get('syllabus', []);
      let breakdown = $('syllabusSubjectBreakdown');
      const paint = () => {
        chapters = get('syllabus', []);
        if (breakdown) {
          let groups = {};
          chapters.forEach((c) => (groups[c.subject] ??= []).push(c));
          breakdown.innerHTML =
            Object.entries(groups)
              .map(([name, items]) => {
                let n = items.filter((x) => x.done).length,
                  p = Math.round((n / items.length) * 100);
                return `<div class="subject-progress"><div><strong>${esc(name)}</strong><small>${n}/${items.length} chapters · ${p}%</small></div><div class="progress"><span style="width:${p}%"></span></div></div>`;
              })
              .join('') || '<small class="muted">Your subject progress will appear here.</small>';
        }
      };
      paint();
      $('syllabusGroups').addEventListener('change', () => setTimeout(paint, 0));
      $('syllabusGroups').addEventListener('click', () => setTimeout(paint, 0));
    }
    // Student tools: extra lightweight calculators.
    if ($('averageMarksBtn'))
      $('averageMarksBtn').onclick = () => {
        let a = $('averageMarksInput')
          .value.split(',')
          .map(Number)
          .filter((x) => Number.isFinite(x) && x >= 0);
        $('averageMarksResult').textContent = a.length
          ? `Average: ${(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2)} across ${a.length} subjects.`
          : 'Enter marks separated by commas.';
      };
    if ($('studyHoursBtn'))
      $('studyHoursBtn').onclick = () => {
        let h = Number($('studyHoursInput').value);
        $('studyHoursResult').textContent =
          Number.isFinite(h) && h >= 0 ? `${h * 60} minutes of study.` : 'Enter a valid number of hours.';
      };
    if ($('changeCalc'))
      $('changeCalc').onclick = () => {
        let a = Number($('changeOld').value),
          b = Number($('changeNew').value);
        $('changeResult').textContent =
          Number.isFinite(a) && Number.isFinite(b) && a > 0
            ? `${Math.abs(((b - a) / a) * 100).toFixed(2)}% ${b >= a ? 'increase' : 'decrease'}.`
            : 'Enter a previous value greater than zero.';
      };
    if ($('dateDiffBtn'))
      $('dateDiffBtn').onclick = () => {
        let a = $('dateFrom').value,
          b = $('dateTo').value;
        $('dateDiffResult').textContent =
          a && b ? `${Math.abs((new Date(b) - new Date(a)) / 86400000)} days apart.` : 'Choose both dates.';
      };
    // Productivity daily plan, habits and goal setting.
    if ($('saveDailyPlan')) {
      let plan = get('dailyPlan', {}),
        habits = get('dailyHabits', {}),
        today = new Date().toISOString().slice(0, 10);
      $('dailyGoal').value = plan.date === today ? plan.goal || '' : '';
      $('dailyTarget').value = String(plan.date === today ? plan.target || 120 : 120);
      document
        .querySelectorAll('[data-habit]')
        .forEach((c) => (c.checked = habits.date === today && !!habits[c.dataset.habit]));
      let update = () => {
        let n = [...document.querySelectorAll('[data-habit]')].filter((x) => x.checked).length;
        $('habitProgress').textContent = `${n} of 4 habits done today`;
      };
      document.querySelectorAll('[data-habit]').forEach(
        (c) =>
          (c.onchange = () => {
            let h = get('dailyHabits', {});
            if (h.date !== today) h = { date: today };
            h[c.dataset.habit] = c.checked;
            set('dailyHabits', h);
            update();
          }),
      );
      $('saveDailyPlan').onclick = () => {
        set('dailyPlan', { date: today, goal: $('dailyGoal').value.trim(), target: Number($('dailyTarget').value) });
        $('dailyPlanStatus').textContent = 'Today’s plan saved.';
      };
      update();
    }
    // Add due date labels to assignment list; existing add/edit and filters remain intact.
    document.querySelectorAll('.assignment-card').forEach((card) => card.classList.add('polished-card'));
    // Reveal on scroll for a subtle motion system, respecting reduced-motion settings.
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !get('reduceMotion', false)) {
      let els = document.querySelectorAll('.panel,.hub-card,.resource-card,.mini-tool');
      let io = new IntersectionObserver(
        (entries) =>
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('in-view');
              io.unobserve(e.target);
            }
          }),
        { threshold: 0.08 },
      );
      els.forEach((e) => io.observe(e));
    }
  });
})();
