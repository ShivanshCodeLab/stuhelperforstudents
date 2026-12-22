(() => {
  const $ = (id) => document.getElementById(id);
  const read = (key, fallback = {}) => {
    try {
      return JSON.parse(localStorage.getItem('dh_' + key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const save = (key, value) => localStorage.setItem('dh_' + key, JSON.stringify(value));
  const fields = ['name', 'email', 'profession', 'institution', 'course', 'year', 'bio'];
  const profile = read('profile', {}),
    prefs = read('studyPrefs', {}),
    appearance = read('appearancePrefs', {
      reduceMotion: read('reduceMotion', false),
      compactLayout: false,
      showTips: true,
    }),
    reminders = read('reminderPrefs', { assignments: true, study: false, weekly: true });
  const roleOptions = ['Student', 'Teacher', 'Lecturer', 'Working professional', 'Freelancer', 'Researcher'];
  const instOptions = ['School', 'College', 'University', 'Coaching institute', 'Online learning'];
  function initials(name) {
    return (
      (name || 'S')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((x) => x[0] || '')
        .join('')
        .toUpperCase() || 'S'
    );
  }
  function setPhoto(el, photo, name) {
    if (!el) return;
    el.innerHTML = '';
    if (photo) {
      const img = document.createElement('img');
      img.src = photo;
      img.alt = 'Profile photo';
      el.append(img);
    } else el.textContent = initials(name);
  }
  function toggleOther(selectId, inputId, selected) {
    const sel = $(selectId),
      input = $(inputId);
    if (!sel || !input) return;
    const show = sel.value === 'Other';
    input.classList.toggle('hidden', !show);
    input.required = show;
    if (show && selected) input.value = selected;
  }
  // Migrate existing free-text profession/institution values without losing user data.
  const oldProfession = profile.profession || '',
    oldInstitution = profile.institution || '';
  $('profileProfession').value = roleOptions.includes(oldProfession) ? oldProfession : oldProfession ? 'Other' : '';
  $('profileProfessionOther').value = roleOptions.includes(oldProfession) ? '' : oldProfession;
  $('profileInstitutionType').value =
    profile.institutionType && [...instOptions, 'Other'].includes(profile.institutionType)
      ? profile.institutionType
      : oldInstitution
        ? 'Other'
        : '';
  $('profileInstitutionOther').value = profile.institutionName || oldInstitution;
  toggleOther('profileProfession', 'profileProfessionOther');
  toggleOther('profileInstitutionType', 'profileInstitutionOther');
  $('profileProfession').addEventListener('change', () => toggleOther('profileProfession', 'profileProfessionOther'));
  $('profileInstitutionType').addEventListener('change', () =>
    toggleOther('profileInstitutionType', 'profileInstitutionOther'),
  );
  fields.forEach((k) => {
    const el = $('profile' + k[0].toUpperCase() + k.slice(1));
    if (el && !['profession', 'institution'].includes(k)) el.value = profile[k] || '';
  });
  function refreshProfile() {
    const name = $('profileName')?.value.trim() || profile.name || 'Your name goes here';
    $('settingsProfileName').textContent = name;
    $('settingsProfileMeta').textContent =
      [profile.profession, profile.course || profile.institution].filter(Boolean).join(' · ') ||
      'Add your details to personalize StuHelper.';
    setPhoto($('settingsAvatar'), profile.photo, name);
    setPhoto($('profilePhotoPreview'), profile.photo, name);
  }
  refreshProfile();
  $('profilePhoto').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas'),
          max = 420,
          scale = Math.min(1, max / Math.max(image.width, image.height));
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        profile.photo = canvas.toDataURL('image/jpeg', 0.82);
        setPhoto($('profilePhotoPreview'), profile.photo, $('profileName').value);
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  $('removeProfilePhoto').addEventListener('click', () => {
    delete profile.photo;
    setPhoto($('profilePhotoPreview'), null, $('profileName').value);
    $('profilePhoto').value = '';
  });
  $('profileForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const next = { ...profile };
    fields.forEach((k) => {
      if (k === 'profession')
        next[k] =
          $('profileProfession').value === 'Other'
            ? $('profileProfessionOther').value.trim()
            : $('profileProfession').value;
      else if (k === 'institution')
        next[k] =
          $('profileInstitutionType').value === 'Other'
            ? $('profileInstitutionOther').value.trim()
            : $('profileInstitutionType').value;
      else next[k] = $('profile' + k[0].toUpperCase() + k.slice(1)).value.trim();
    });
    next.institutionType = $('profileInstitutionType').value;
    next.institutionName = $('profileInstitutionOther').value.trim();
    if ($('profileProfession').value === 'Other' && !next.profession) {
      $('profileStatus').textContent = 'Please enter your profession.';
      return;
    }
    if ($('profileInstitutionType').value === 'Other' && !next.institution) {
      $('profileStatus').textContent = 'Please enter your institution.';
      return;
    }
    save('profile', next);
    Object.assign(profile, next);
    refreshProfile();
    $('profileStatus').textContent = '✓ Personal details saved on this device.';
  });
  $('studyPrefsForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const next = {
      focus: Number($('prefFocus').value),
      break: Number($('prefBreak').value),
      weeklyGoal: Number($('prefWeeklyGoal').value) || 300,
      academicYear: $('prefAcademicYear').value.trim(),
      subjects: $('prefSubjects').value.trim(),
    };
    save('studyPrefs', next);
    $('studyPrefsStatus').textContent = '✓ Study preferences saved.';
  });
  $('prefFocus').value = String(prefs.focus || 25);
  $('prefBreak').value = String(prefs.break || 5);
  $('prefWeeklyGoal').value = prefs.weeklyGoal || 300;
  $('prefAcademicYear').value = prefs.academicYear || '';
  $('prefSubjects').value = prefs.subjects || '';
  const appearanceIds = { reduceMotion: 'reduceMotion', compactLayout: 'compactLayout', showTips: 'showTips' };
  Object.entries(appearanceIds).forEach(([key, id]) => {
    const el = $(id);
    el.checked = !!appearance[key];
    el.addEventListener('change', () => {
      appearance[key] = el.checked;
      save('appearancePrefs', appearance);
      if (key === 'reduceMotion') {
        save('reduceMotion', el.checked);
        document.body.classList.toggle('reduced-motion', el.checked);
      }
      if (key === 'compactLayout') document.body.classList.toggle('compact-layout', el.checked);
      $('appearanceStatus').textContent = 'Preferences saved.';
    });
  });
  const reminderIds = { assignments: 'remindAssignments', study: 'remindStudy', weekly: 'remindWeekly' };
  Object.entries(reminderIds).forEach(([key, id]) => {
    const el = $(id);
    el.checked = !!reminders[key];
    el.addEventListener('change', () => {
      reminders[key] = el.checked;
      save('reminderPrefs', reminders);
      $('reminderStatus').textContent = 'Reminder preferences saved.';
    });
  });
  document.querySelectorAll('[data-settings-tab]').forEach((btn) =>
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-settings-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      document
        .querySelectorAll('[data-settings-panel]')
        .forEach((p) => p.classList.toggle('active', p.dataset.settingsPanel === btn.dataset.settingsTab));
    }),
  );
  $('exportData')?.addEventListener('click', () => {
    const data = {
      exportedAt: new Date().toISOString(),
      app: 'StuHelper',
      data: Object.fromEntries(
        Object.keys(localStorage)
          .filter((k) => k.startsWith('dh_'))
          .map((k) => [
            k,
            (() => {
              try {
                return JSON.parse(localStorage.getItem(k));
              } catch {
                return localStorage.getItem(k);
              }
            })(),
          ]),
      ),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'dochelper-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
    $('settingsStatus').textContent = 'Backup downloaded.';
  });
  $('importData')?.addEventListener('click', () => $('importFile').click());
  $('importFile')?.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== 'StuHelper' || !j.data || typeof j.data !== 'object') throw new Error('bad');
      const keys = Object.keys(j.data).filter((k) => /^dh_[A-Za-z0-9_]+$/.test(k));
      if (!keys.length) throw new Error('empty');
      if (
        !confirm(
          'Restore ' + keys.length + ' saved items from this backup? Matching data on this device will be replaced.',
        )
      )
        return;
      keys.forEach((k) => localStorage.setItem(k, JSON.stringify(j.data[k])));
      $('settingsStatus').textContent = 'Backup restored. Reloading…';
      setTimeout(() => location.reload(), 700);
    } catch (_) {
      $('settingsStatus').textContent = 'That file is not a valid StuHelper backup.';
    }
  });
  $('clearProfile')?.addEventListener('click', () => {
    if (!confirm('Clear your personal details and study preferences?')) return;
    ['profile', 'studyPrefs', 'appearancePrefs', 'reminderPrefs'].forEach((k) => localStorage.removeItem('dh_' + k));
    location.reload();
  });
  $('clearData')?.addEventListener('click', () => {
    if (
      !confirm(
        'Clear ALL StuHelper data saved in this browser? This cannot be undone. Export a backup first if needed.',
      )
    )
      return;
    Object.keys(localStorage)
      .filter((k) => k.startsWith('dh_'))
      .forEach((k) => localStorage.removeItem(k));
    $('settingsStatus').textContent = 'All StuHelper browser data cleared.';
    setTimeout(() => location.reload(), 900);
  });
  document.body.classList.toggle('compact-layout', !!appearance.compactLayout);
  document.body.classList.toggle('reduced-motion', !!appearance.reduceMotion);
})();
