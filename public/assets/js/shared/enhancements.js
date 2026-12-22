// StuHelper extended study workspace features
(() => {
  const $ = (id) => document.getElementById(id),
    get = (k, d = []) => {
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
    // Dashboard and personal workspace summaries
    if ($('dashChapters') && !$('ovRoot')) {
      let ch = get('syllabus'),
        as = get('assignments'),
        lib = get('library'),
        done = ch.filter((x) => x.done).length;
      $('dashChapters').textContent = `${done}/${ch.length}`;
      $('dashAssignments').textContent = as.filter(
        (x) => !x.done && x.due >= new Date().toISOString().slice(0, 10),
      ).length;
      $('dashResources').textContent = lib.length;
      $('dashFocus').textContent = get('focusMinutes', 0) + ' min';
      let up = as
        .filter((x) => !x.done && x.due)
        .sort((a, b) => a.due.localeCompare(b.due))
        .slice(0, 4);
      $('dashUpcoming').innerHTML = up.length
        ? up
            .map(
              (x) =>
                `<div class="upcoming-item"><strong>${esc(x.title)}</strong><small>${esc(x.subject || 'General')} · ${new Date(x.due + 'T00:00:00').toLocaleDateString()}</small></div>`,
            )
            .join('')
        : '<div class="empty-state">No upcoming deadlines. Nice work!</div>';
    }
    // Syllabus filters and enhanced metadata (the original add/remove/check handlers remain intact).
    const syllabus = $('syllabusGroups');
    if (syllabus) {
      let chapters = get('syllabus');
      const refresh = () => {
        let sub = $('syllabusSubjectFilter')?.value || 'all',
          st = $('syllabusStatusFilter')?.value || 'all';
        let subjects = [...new Set(chapters.map((x) => x.subject))];
        if ($('syllabusSubjectFilter')) {
          $('syllabusSubjectFilter').innerHTML =
            '<option value="all">All subjects</option>' + subjects.map((x) => `<option>${esc(x)}</option>`).join('');
          $('syllabusSubjectFilter').value = sub;
        }
        let cards = [...syllabus.querySelectorAll('.syllabus-group')];
        cards.forEach((card) => {
          let name = card.querySelector('h2')?.textContent || '';
          card.style.display = sub === 'all' || sub === name ? '' : 'none';
          card.querySelectorAll('.file-item').forEach((row) => {
            let checked = !!row.querySelector('input')?.checked;
            row.style.display =
              st === 'all' || (st === 'done' && checked) || (st === 'pending' && !checked) ? '' : 'none';
          });
        });
        let done = chapters.filter((x) => x.done).length;
        $('syllabusProgressDetail').textContent = chapters.length
          ? `${done} of ${chapters.length} chapters complete · ${Math.round((done / chapters.length) * 100)}% overall.`
          : 'Add chapters to see your subject breakdown.';
      };
      $('syllabusSubjectFilter')?.addEventListener('change', refresh);
      $('syllabusStatusFilter')?.addEventListener('change', refresh);
      $('addChapter')?.addEventListener('click', () => {
        setTimeout(() => {
          let all = get('syllabus');
          let newest = all[all.length - 1];
          if (newest) {
            newest.priority = $('syllabusPriority')?.value || 'Medium';
            newest.target = $('syllabusTarget')?.value || '';
            set('syllabus', all);
          }
        }, 20);
      });
      $('syllabusGroups').addEventListener('change', () =>
        setTimeout(() => {
          chapters = get('syllabus');
          refresh();
        }, 0),
      );
      $('syllabusGroups').addEventListener('click', () =>
        setTimeout(() => {
          chapters = get('syllabus');
          refresh();
        }, 0),
      );
      setTimeout(refresh, 60);
    }
    // Assignment extra fields and quick views.
    if ($('addAssignment'))
      $('addAssignment').addEventListener('click', () =>
        setTimeout(() => {
          let a = get('assignments');
          if (a.length) {
            a[a.length - 1].estimate = $('assignmentEstimate')?.value || '';
            a[a.length - 1].details = $('assignmentDetails')?.value || '';
            set('assignments', a);
            if ($('assignmentEstimate')) $('assignmentEstimate').value = '';
            if ($('assignmentDetails')) $('assignmentDetails').value = '';
          }
        }, 20),
      );
    document.querySelectorAll('[data-assignment-view]').forEach(
      (b) =>
        (b.onclick = () => {
          document.querySelectorAll('[data-assignment-view]').forEach((x) => x.classList.toggle('active', x === b));
          let v = b.dataset.assignmentView;
          document.querySelectorAll('.assignment-card').forEach((row) => {
            let done = row.classList.contains('is-done'),
              late = !!row.querySelector('.overdue-label');
            row.style.display =
              v === 'all' || (v === 'done' && done) || (v === 'pending' && !done) || (v === 'overdue' && late)
                ? ''
                : 'none';
          });
        }),
    );
    // Student toolkit additions.
    if ($('addFlashcard')) {
      $('addFlashcard').onclick = () => {
        let q = $('flashQuestion').value.trim(),
          a = $('flashAnswer').value.trim();
        if (!q || !a) return;
        let cards = get('flashcards');
        cards.push({ q, a });
        set('flashcards', cards);
        $('flashQuestion').value = '';
        $('flashAnswer').value = '';
        showCard();
      };
      let idx = 0,
        showing = false;
      function showCard() {
        let c = get('flashcards');
        if (!c.length) {
          $('flashcardPractice').textContent = 'No flashcards yet.';
          return;
        }
        idx %= c.length;
        $('flashcardPractice').innerHTML =
          `<strong>${showing ? 'Answer' : 'Question'} ${idx + 1}/${c.length}</strong><p>${esc(showing ? c[idx].a : c[idx].q)}</p><button class="btn secondary" id="flipFlash">${showing ? 'Next card' : 'Reveal answer'}</button>`;
        $('flipFlash').onclick = () => {
          if (showing) idx++;
          showing = !showing;
          showCard();
        };
      }
      showCard();
    }
    if ($('saveExamDate')) {
      $('examDate').value = get('examDate', '');
      const update = () => {
        let d = $('examDate').value;
        if (!d) {
          $('examCountdown').textContent = 'Choose your exam date.';
          return;
        }
        let days = Math.ceil((new Date(d + 'T00:00:00') - new Date(new Date().toDateString())) / 86400000);
        $('examCountdown').textContent =
          days < 0
            ? 'That date has passed.'
            : days === 0
              ? 'Your exam is today!'
              : `${days} day${days === 1 ? '' : 's'} to go`;
      };
      $('saveExamDate').onclick = () => {
        set('examDate', $('examDate').value);
        update();
      };
      update();
    }
    if ($('calcTarget'))
      $('calcTarget').onclick = () => {
        let a = Number($('targetCurrent').value),
          b = Number($('targetGoal').value);
        $('targetResult').textContent =
          Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b <= 100
            ? `You need to improve by ${Math.max(0, b - a).toFixed(1)} percentage points.`
            : 'Enter valid percentages from 0 to 100.';
      };
    if ($('pickSubject'))
      $('pickSubject').onclick = () => {
        let a = $('subjectChoices')
          .value.split(',')
          .map((x) => x.trim())
          .filter(Boolean);
        $('pickedSubject').textContent = a.length
          ? a[Math.floor(Math.random() * a.length)]
          : 'Add at least one subject.';
      };
    // Productivity cards are all visible together; extra metrics and autosave actions.
    if ($('todoProgressText')) {
      let t = get('todos'),
        done = t.filter((x) => x.done).length;
      $('todoProgressText').textContent = `${done} of ${t.length} complete`;
      $('todoProgressBar').style.width = (t.length ? (done / t.length) * 100 : 0) + '%';
      $('prodTasksDone').textContent = done;
      $('prodFocusCount').textContent = get('focusSessions', 0);
      $('prodStreak').textContent = get('focusStreak', 0);
      $('addTodo')?.addEventListener('click', () =>
        setTimeout(() => {
          let a = get('todos');
          if (a.length) {
            a[a.length - 1].due = $('todoDue')?.value || '';
            a[a.length - 1].category = $('todoCategory')?.value || 'Study';
            set('todos', a);
            $('todoDue').value = '';
          }
          let d = a.filter((x) => x.done).length;
          $('todoProgressText').textContent = `${d} of ${a.length} complete`;
          $('todoProgressBar').style.width = (a.length ? (d / a.length) * 100 : 0) + '%';
          $('prodTasksDone').textContent = d;
        }, 20),
      );
      $('todoList')?.addEventListener('change', () =>
        setTimeout(() => {
          let a = get('todos'),
            d = a.filter((x) => x.done).length;
          $('todoProgressText').textContent = `${d} of ${a.length} complete`;
          $('todoProgressBar').style.width = (a.length ? (d / a.length) * 100 : 0) + '%';
          $('prodTasksDone').textContent = d;
        }, 0),
      );
    }
  });
})();
