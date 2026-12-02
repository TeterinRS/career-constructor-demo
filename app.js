const byId = id => document.getElementById(id);
const profile = byId('profile');
const dialog = byId('role-dialog');
const levels = ['Не отмечен', 'Начальный', 'Средний', 'Продвинутый'];
const threshold = 60;

function skillName(key) {
  return hardSkills[key]?.[0] ?? softSkills[key];
}

function selectedSkills() {
  return Object.fromEntries(Array.from(new FormData(profile), ([key, value]) => [key, Number(value)]));
}

function scoreRole(role, skills) {
  const total = role.requirements.reduce((sum, [, , weight]) => sum + weight, 0);
  const earned = role.requirements.reduce((sum, [key, target, weight]) => {
    return sum + weight * Math.min((skills[key] ?? 0) / target, 1);
  }, 0);
  return 100 * earned / total;
}

function roleCard(role, score) {
  return `<article class="card">
    <div class="card-top"><span class="area">${role.department}</span>${score === undefined ? '' : `<strong class="score">${Math.floor(score)}% <small>совпадение</small></strong>`}</div>
    <h3>${role.title}</h3><p>${role.summary}</p>
    <p class="meta">${[role.format, role.city].filter(Boolean).join(' · ')}</p>
    <span class="status ${role.open ? 'open' : ''}">${role.open ? 'Открыт подбор' : 'Роль в каталоге'}</span>
    <button class="detail-button" data-role="${role.id}">Открыть роль</button>
  </article>`;
}

function renderCatalog() {
  const normalize = value => value.toLowerCase().replaceAll('ё', 'е');
  const words = normalize(byId('query').value).trim().split(/\s+/).filter(Boolean);
  const format = byId('format').value;
  const useCity = format === 'Офис' || format === 'Гибрид';
  byId('city-field').hidden = !useCity;
  if (!useCity) byId('city').value = '';
  const city = byId('city').value;
  const department = byId('department').value;
  const filtered = roles.filter(role => (
    words.every(word => normalize(role.title + ' ' + role.department + ' ' + role.summary + ' ' + (role.requirementsNote ?? '') + ' ' + role.requirements.map(([key]) => skillName(key)).join(' ')).includes(word)) &&
    (!format || role.format === format) && (!city || role.city === city) &&
    (!department || role.department === department)
  ));
  byId('count').textContent = `Ролей найдено: ${filtered.length}`;
  byId('roles').innerHTML = filtered.length ? filtered.map(role => roleCard(role)).join('') :
    '<p class="empty">Подходящих ролей нет. Попробуй изменить запрос или фильтры.</p>';
}

function renderMatches(moveFocus = false) {
  const skills = selectedSkills();
  const hasSkills = Object.values(skills).some(Boolean);
  const results = hasSkills ? roles.map(role => ({role, score: scoreRole(role, skills)}))
    .filter(item => item.score >= threshold).sort((a, b) => b.score - a.score) : [];
  byId('match-results').hidden = false;
  byId('match-message').textContent = !hasSkills ? 'Отметь хотя бы один навык.' :
    results.length ? `Ролей найдено: ${results.length}. Совпадение учитывает уровень и вес каждого требования.` :
    'Пока нет ролей с совпадением от 60%. Можно уточнить навыки или посмотреть каталог.';
  byId('matches').innerHTML = results.map(({role, score}) => roleCard(role, score)).join('');
  if (moveFocus) byId('match-title').focus();
}

function requirementText(key, target) {
  return hardSkills[key] ? `${levels[target]} · ${hardSkills[key][target]}` : 'Поведенческий навык';
}

function openRole(role, fromMatch) {
  const skills = fromMatch ? selectedSkills() : null;
  const missing = skills ? role.requirements.filter(([key, target]) => (skills[key] ?? 0) < target) : role.requirements;
  const learning = missing.map(([key]) => `<div class="learning"><h4>${skillName(key)}</h4>${(courses[key] ?? [['Учебные материалы', 'Пока не добавлены', '']]).map(([type, name, description, url]) =>
    `<p><span class="area">${type}</span> ${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${name}</a>` : `<strong>${name}</strong>`}<br><span class="muted">${description}</span></p>`).join('')}</div>`).join('');
  byId('detail').innerHTML = `
    <p class="meta">${[role.department, role.format, role.city].filter(Boolean).join(' · ')}</p>
    <h2 id="role-title">${role.title}</h2><p>${role.summary}</p>
    <p><span class="status ${role.open ? 'open' : ''}">${role.open ? 'Открыт подбор' : 'Сейчас подбор закрыт'}</span>
    ${skills ? ` <strong class="score">${Math.floor(scoreRole(role, skills))}% совпадение</strong>` : ''}</p>
    <h3>Требования к роли</h3>
    ${role.requirementsNote ? `<p>${role.requirementsNote}</p>` : ''}
    ${role.sources ? '<p class="muted">Уровни и веса навыков предложены для подбора в прототипе.</p>' : ''}
    <ul class="requirements">${role.requirements.map(([key, target, weight, required]) => {
      const current = skills?.[key] ?? 0;
      return `<li><strong>${skillName(key)}</strong><span>${requirementText(key, target)}</span>
      <small>${required ? 'Обязательный' : 'Желательный'} · вес ${weight}${skills ? (current >= target ? ' · Уже есть' : current ? ` · Твой уровень: ${levels[current].toLowerCase()}` : ' · Не отмечен') : ''}</small></li>`;
    }).join('')}</ul>
    <h3>${skills ? 'Что подтянуть и где учиться' : 'Где получить навыки'}</h3>
    ${learning || '<p>По выбранным уровням все навыки этой роли уже есть.</p>'}
    ${role.sources ? `<h3>Публикации HeadHunter</h3><ul>${role.sources.map((url, index) =>
      `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${role.sources.length > 1 ? 'Публикация ' + (index + 1) : 'Вакансия на HeadHunter'}</a></li>`).join('')}</ul>` : ''}`;
  dialog.scrollTop = 0;
  dialog.showModal();
  byId('close-dialog').focus();
}

function setMode(match) {
  byId('catalog').hidden = match;
  byId('match').hidden = !match;
  byId('catalog-tab').setAttribute('aria-pressed', String(!match));
  byId('match-tab').setAttribute('aria-pressed', String(match));
}

for (const department of [...new Set(roles.map(role => role.department))].sort((a,b) => a.localeCompare(b,'ru'))) {
  byId('department').add(new Option(department));
}
byId('soft').innerHTML = Object.entries(softSkills).map(([key, name]) =>
  `<label><input type="checkbox" name="${key}" value="1"> ${name}</label>`).join('');
byId('hard').innerHTML = Object.entries(hardSkills).map(([key, [name, ...examples]]) =>
  `<label>${name}<select name="${key}"><option value="0">Выбери уровень</option>${examples.map((example, i) =>
    `<option value="${i + 1}">${levels[i + 1]} · ${example}</option>`).join('')}</select></label>`).join('');

byId('query').addEventListener('input', renderCatalog);
for (const id of ['format', 'city', 'department']) byId(id).addEventListener('change', renderCatalog);
byId('catalog-tab').addEventListener('click', () => setMode(false));
byId('match-tab').addEventListener('click', () => setMode(true));
profile.addEventListener('submit', event => { event.preventDefault(); renderMatches(true); });
profile.addEventListener('change', () => { if (!byId('match-results').hidden) renderMatches(); });
document.addEventListener('click', event => {
  const button = event.target.closest('[data-role]');
  if (button) openRole(roles.find(role => role.id === button.dataset.role), Boolean(button.closest('#matches')));
});
byId('close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
renderCatalog();
