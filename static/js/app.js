/* ═══════════════════════════════════════
   TALENTBRIDGE — APP.JS
═══════════════════════════════════════ */

let currentRole = null;
let allCompanies = [];
let selectedRole = 'user';
let currentFeedbackAppId = null;

// ─── INIT ──────────────────────────────
window.onload = async () => {
  const res = await fetch('/api/me');
  const data = await res.json();
  if (data.logged_in) {
    currentRole = data.role;
    updateNavForLoggedIn(data);
    showPage('dashboard');
  } else {
    showPage('home');
  }
};

// ─── NAVIGATION ────────────────────────
function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + page)?.classList.add('active');
  window.scrollTo(0,0);

  if (page === 'dashboard') {
    loadDashboard();
  }
  if (page === 'register') {
    selectRole('user');
  }
}

function updateNavForLoggedIn(data) {
  document.getElementById('loginBtn').style.display = 'none';
  document.getElementById('registerBtn').style.display = 'none';
  document.getElementById('logoutBtn').style.display = 'inline-flex';
  document.getElementById('dashLink').style.display = 'inline';
}

async function doLogout() {
  await fetch('/api/logout');
  currentRole = null;
  document.getElementById('loginBtn').style.display = '';
  document.getElementById('registerBtn').style.display = '';
  document.getElementById('logoutBtn').style.display = 'none';
  document.getElementById('dashLink').style.display = 'none';
  showPage('home');
}

// ─── AUTH ──────────────────────────────
function selectRole(role) {
  selectedRole = role;
  document.getElementById('roleUser').classList.toggle('active', role === 'user');
  document.getElementById('roleSH').classList.toggle('active', role === 'software_house');
  document.getElementById('nameLabel').textContent = role === 'user' ? 'Full Name' : 'Company Name';
  document.getElementById('skillsGroup').style.display = role === 'user' ? 'block' : 'none';
}

async function doRegister() {
  hideAlert('registerError');
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  
  if (!name || !email || !password) {
    showAlert('registerError', 'Please fill all fields!');
    return;
  }
  if (password.length < 6) {
    showAlert('registerError', 'Password must be at least 6 characters!');
    return;
  }

  let skills = [];
  if (selectedRole === 'user') {
    document.querySelectorAll('#skillsGrid input:checked').forEach(cb => skills.push(cb.value));
  }

  const res = await fetch('/api/register', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ name, email, password, role: selectedRole, skills })
  });
  const data = await res.json();
  
  if (data.success) {
    showAlert('registerSuccess', '✅ Account created! Please login now.', 'registerSuccess');
    setTimeout(() => showPage('login'), 1500);
  } else {
    showAlert('registerError', data.message);
  }
}

async function doLogin() {
  hideAlert('loginError');
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  if (!email || !password) {
    showAlert('loginError', 'Please enter email and password!');
    return;
  }

  const res = await fetch('/api/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();

  if (data.success) {
    currentRole = data.role;
    const me = await (await fetch('/api/me')).json();
    updateNavForLoggedIn(me);
    showPage('dashboard');
  } else {
    showAlert('loginError', data.message || 'Invalid credentials!');
  }
}

// ─── DASHBOARD ─────────────────────────
async function loadDashboard() {
  const res = await fetch('/api/me');
  const me = await res.json();
  if (!me.logged_in) { showPage('login'); return; }

  currentRole = me.role;

  if (me.role === 'user') {
    document.getElementById('userSidebar').style.display = '';
    document.getElementById('shSidebar').style.display = 'none';
    document.getElementById('sidebarName').textContent = me.name;
    document.getElementById('sidebarAvatar').textContent = me.name.charAt(0).toUpperCase();
    
    // Show user tabs, hide SH tabs
    document.querySelectorAll('[id^="tab-sh"]').forEach(t => { t.style.display='none'; });
    document.querySelectorAll('[id^="tab-my"], [id^="tab-companies"]').forEach(t => { t.style.removeProperty('display'); });
    
    switchTab('myProfile', document.querySelector('#userSidebar .nav-item'));
    loadUserProfile();
  } else {
    document.getElementById('userSidebar').style.display = 'none';
    document.getElementById('shSidebar').style.display = '';
    document.getElementById('shSidebarName').textContent = me.name;
    document.getElementById('shSidebarAvatar').textContent = me.name.charAt(0).toUpperCase();

    document.querySelectorAll('[id^="tab-my"], [id^="tab-companies"]').forEach(t => { t.style.display='none'; });
    document.querySelectorAll('[id^="tab-sh"]').forEach(t => { t.style.removeProperty('display'); });

    switchTab('shProfile', document.querySelector('#shSidebar .nav-item'));
    loadSHProfile();
  }
}

function switchTab(tabId, el) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('tab-' + tabId)?.classList.add('active');
  if (el) el.classList.add('active');

  // Lazy load
  if (tabId === 'companies') loadCompanies();
  if (tabId === 'myApplications') loadMyApplications();
  if (tabId === 'shJobs') loadSHJobs();
  if (tabId === 'shResumes') loadSHResumes();
  if (tabId === 'myResume') loadUserResume();
}

// ─── USER PROFILE ──────────────────────
async function loadUserProfile() {
  const res = await fetch('/api/user/profile');
  const data = await res.json();
  if (!data.success) return;
  const u = data.user;
  document.getElementById('uName').value = u.name;
  
  // Set skill checkboxes
  document.querySelectorAll('#profileSkillsGrid input').forEach(cb => {
    cb.checked = (u.skills || []).includes(cb.value);
  });
}

async function saveUserProfile() {
  const name = document.getElementById('uName').value.trim();
  const skills = [];
  document.querySelectorAll('#profileSkillsGrid input:checked').forEach(cb => skills.push(cb.value));

  const res = await fetch('/api/user/update', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ name, skills })
  });
  const data = await res.json();
  showAlert('profileMsg', data.success ? '✅ Profile saved!' : '❌ Error saving.', data.success ? 'alert-success' : 'alert-error');
}

async function loadUserResume() {
  const res = await fetch('/api/user/profile');
  const data = await res.json();
  if (!data.success) return;
  const u = data.user;
  
  const zone = document.getElementById('resumeZone');
  const status = document.getElementById('resumeStatus');
  
  if (u.resume) {
    zone.style.display = 'none';
    status.style.display = 'flex';
    document.getElementById('resumeName').textContent = u.resume_filename || u.resume;
    document.getElementById('resumeViewLink').href = '/static/uploads/' + u.resume;
  } else {
    zone.style.display = 'block';
    status.style.display = 'none';
  }
}

async function uploadResume() {
  const fileInput = document.getElementById('resumeFile') || document.getElementById('resumeFileReplace');
  const actualInput = document.getElementById('resumeFile').files.length ? 
    document.getElementById('resumeFile') : document.getElementById('resumeFileReplace');
  
  if (!actualInput.files.length) return;
  const file = actualInput.files[0];
  
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    showAlert('resumeMsg', '❌ Only PDF files are allowed!', 'alert-error');
    return;
  }
  
  const formData = new FormData();
  formData.append('resume', file);
  
  const res = await fetch('/api/user/upload_resume', { method:'POST', body:formData });
  const data = await res.json();
  
  if (data.success) {
    showAlert('resumeMsg', '✅ Resume uploaded successfully!', 'alert-success');
    loadUserResume();
  } else {
    showAlert('resumeMsg', '❌ ' + (data.message || 'Upload failed!'), 'alert-error');
  }
}

// ─── COMPANIES ─────────────────────────
async function loadCompanies() {
  const res = await fetch('/api/software_houses');
  const data = await res.json();
  allCompanies = data.software_houses || [];
  renderCompanies(allCompanies);
}

function filterCompanies() {
  const q = document.getElementById('companySearch').value.toLowerCase();
  const filtered = allCompanies.filter(sh =>
    sh.name.toLowerCase().includes(q) ||
    (sh.location || '').toLowerCase().includes(q) ||
    (sh.expertise || []).some(e => e.toLowerCase().includes(q))
  );
  renderCompanies(filtered);
}

function renderCompanies(list) {
  const container = document.getElementById('companiesList');
  if (!list.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🏢</div><p>No companies found</p></div>`;
    return;
  }
  container.innerHTML = list.map(sh => `
    <div class="company-card" onclick="openCompanyModal('${sh.id}')">
      <div class="company-header">
        <div class="company-avatar">${sh.name.charAt(0).toUpperCase()}</div>
        <div>
          <div class="company-name">${sh.name}</div>
          <div class="company-loc">📍 ${sh.location || 'Location not set'}</div>
        </div>
      </div>
      <div class="company-desc">${sh.description || 'No description provided yet.'}</div>
      <div class="company-tags">
        ${(sh.expertise || []).slice(0,3).map(e => `<span class="tag">${e}</span>`).join('')}
        ${sh.employees ? `<span class="tag">👥 ${sh.employees}</span>` : ''}
      </div>
      <div class="company-jobs-count">💼 ${(sh.jobs || []).length} open position${(sh.jobs||[]).length !== 1 ? 's' : ''}</div>
    </div>
  `).join('');
}

function openCompanyModal(shId) {
  const sh = allCompanies.find(s => s.id === shId);
  if (!sh) return;
  
  const modal = document.getElementById('companyModal');
  const jobs = sh.jobs || [];
  
  document.getElementById('modalContent').innerHTML = `
    <div class="modal-company-header">
      <div class="modal-company-avatar">${sh.name.charAt(0).toUpperCase()}</div>
      <div>
        <div class="modal-company-name">${sh.name}</div>
        <div class="modal-company-loc">📍 ${sh.location || 'N/A'}</div>
      </div>
    </div>
    
    <div class="modal-info-grid">
      <div class="modal-info-item"><div class="modal-info-label">Founded</div><div class="modal-info-value">${sh.founded || 'N/A'}</div></div>
      <div class="modal-info-item"><div class="modal-info-label">Employees</div><div class="modal-info-value">${sh.employees || 'N/A'}</div></div>
      <div class="modal-info-item"><div class="modal-info-label">Contact</div><div class="modal-info-value">${sh.contact || 'N/A'}</div></div>
      <div class="modal-info-item"><div class="modal-info-label">Website</div><div class="modal-info-value">${sh.website ? `<a href="${sh.website}" target="_blank" style="color:var(--accent)">${sh.website}</a>` : 'N/A'}</div></div>
    </div>
    
    ${sh.description ? `<p style="color:var(--text2);font-size:14px;margin-bottom:24px;line-height:1.6">${sh.description}</p>` : ''}
    
    ${(sh.expertise||[]).length ? `
      <div style="margin-bottom:24px">
        <div class="modal-section-title">🎯 Areas of Expertise</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          ${sh.expertise.map(e => `<span class="tag">${e}</span>`).join('')}
        </div>
      </div>` : ''}
    
    <div class="modal-section-title">💼 Open Positions (${jobs.length})</div>
    ${jobs.length === 0 ? `<div class="empty-state" style="padding:24px"><p>No open positions currently</p></div>` :
      jobs.map(j => `
        <div class="modal-job-item">
          <div>
            <div class="modal-job-title">${j.title}</div>
            <div class="modal-job-type">${j.type} · ${j.description ? j.description.substring(0,60)+'...' : ''}</div>
          </div>
          <button class="btn-primary" onclick="applyToJob('${sh.id}', '${j.title}', '${sh.name}')">Apply →</button>
        </div>
      `).join('')}
  `;
  
  modal.classList.add('open');
}

function closeModal(e) {
  if (e.target === document.getElementById('companyModal')) closeCompanyModal();
}
function closeCompanyModal() {
  document.getElementById('companyModal').classList.remove('open');
}

async function applyToJob(shId, jobTitle, shName) {
  const res = await fetch('/api/user/apply', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ sh_id: shId, job_title: jobTitle })
  });
  const data = await res.json();
  
  closeCompanyModal();
  
  // Show result as overlay message
  const msg = document.createElement('div');
  msg.style.cssText = `position:fixed;bottom:24px;right:24px;z-index:9999;
    background:var(--card);border:1px solid var(--border);border-radius:12px;
    padding:16px 24px;font-size:14px;max-width:360px;box-shadow:0 8px 32px rgba(0,0,0,0.5);
    color:${data.success ? '#86efac' : '#fca5a5'}`;
  msg.textContent = data.message || (data.success ? '✅ Applied!' : '❌ Error');
  document.body.appendChild(msg);
  setTimeout(() => msg.remove(), 4000);
}

// ─── MY APPLICATIONS ───────────────────
async function loadMyApplications() {
  const res = await fetch('/api/user/my_applications');
  const data = await res.json();
  const container = document.getElementById('applicationsList');
  const apps = data.applications || [];
  
  if (!apps.length) {
    container.innerHTML = `<div class="empty-msg"><div class="icon">📋</div><p>You haven't applied to any positions yet.<br><a href="#" onclick="switchTab('companies', document.querySelector('#userSidebar .nav-item:nth-child(3)'))" style="color:var(--accent)">Browse companies →</a></p></div>`;
    return;
  }
  
  container.innerHTML = apps.map(a => `
    <div class="app-card">
      <div>
        <div class="app-title">${a.job_title}</div>
        <div class="app-meta">🏢 ${a.sh_name} · Applied ${formatDate(a.applied_at)}</div>
        ${a.skill_match ? '' : '<div style="font-size:12px;color:var(--yellow);margin-top:4px">⚠️ Skills may not fully match this role</div>'}
        ${a.feedback ? `<div class="feedback-box">💬 <b>Feedback:</b> ${a.feedback}</div>` : ''}
      </div>
      <div>
        <span class="status-badge status-${a.status}">${statusLabel(a.status)}</span>
      </div>
    </div>
  `).join('');
}

// ─── SH PROFILE ────────────────────────
async function loadSHProfile() {
  const res = await fetch('/api/sh/profile');
  const data = await res.json();
  if (!data.success) return;
  const sh = data.sh;
  
  document.getElementById('shName').value = sh.name;
  document.getElementById('shFounded').value = sh.founded;
  document.getElementById('shDesc').value = sh.description;
  document.getElementById('shEmployees').value = sh.employees;
  document.getElementById('shLocation').value = sh.location;
  document.getElementById('shContact').value = sh.contact;
  document.getElementById('shWebsite').value = sh.website;
  
  document.querySelectorAll('#tab-shProfile .skill-chip input').forEach(cb => {
    cb.checked = (sh.expertise || []).includes(cb.value);
  });
}

async function saveSHProfile() {
  const expertise = [];
  document.querySelectorAll('#tab-shProfile .skill-chip input:checked').forEach(cb => expertise.push(cb.value));
  
  const res = await fetch('/api/sh/update', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({
      name: document.getElementById('shName').value,
      founded: document.getElementById('shFounded').value,
      description: document.getElementById('shDesc').value,
      employees: document.getElementById('shEmployees').value,
      location: document.getElementById('shLocation').value,
      contact: document.getElementById('shContact').value,
      website: document.getElementById('shWebsite').value,
      expertise
    })
  });
  const data = await res.json();
  showAlert('shProfileMsg', data.success ? '✅ Profile saved!' : '❌ Error', data.success ? 'alert-success' : 'alert-error');
}

// ─── SH JOBS ───────────────────────────
async function loadSHJobs() {
  const res = await fetch('/api/sh/jobs');
  const data = await res.json();
  const container = document.getElementById('jobsList');
  const jobs = data.jobs || [];
  
  if (!jobs.length) {
    container.innerHTML = `<div class="empty-msg"><div class="icon">💼</div><p>No jobs posted yet. Click "Post New Job" to add one.</p></div>`;
    return;
  }
  container.innerHTML = jobs.map(j => `
    <div class="job-card">
      <div>
        <div class="job-title">${j.title}</div>
        <div class="job-meta">
          <span class="job-tag">${j.type}</span>
          <span style="color:var(--text2);font-size:13px">Posted ${formatDate(j.posted_at)}</span>
        </div>
      </div>
      <button class="btn-ghost" onclick="deleteJob('${j.id}')">🗑 Remove</button>
    </div>
  `).join('');
}

function showAddJobForm() {
  const form = document.getElementById('addJobForm');
  form.style.display = form.style.display === 'none' ? 'block' : 'none';
}

async function postJob() {
  const title = document.getElementById('jobTitle').value;
  const type = document.getElementById('jobType').value;
  const description = document.getElementById('jobDesc').value;
  const requirements = document.getElementById('jobReq').value;
  
  const res = await fetch('/api/sh/jobs', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ title, type, description, requirements })
  });
  const data = await res.json();
  if (data.success) {
    showAlert('jobMsg', '✅ Job posted!', 'alert-success');
    document.getElementById('jobDesc').value = '';
    document.getElementById('jobReq').value = '';
    setTimeout(() => { 
      document.getElementById('addJobForm').style.display = 'none';
      loadSHJobs();
    }, 1000);
  } else {
    showAlert('jobMsg', '❌ Error posting job.', 'alert-error');
  }
}

async function deleteJob(jobId) {
  if (!confirm('Remove this job posting?')) return;
  const res = await fetch('/api/sh/jobs', {
    method:'DELETE',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ job_id: jobId })
  });
  const data = await res.json();
  if (data.success) loadSHJobs();
}

// ─── SH RESUMES ────────────────────────
async function loadSHResumes() {
  const res = await fetch('/api/sh/applications');
  const data = await res.json();
  const apps = data.applications || [];
  
  document.getElementById('resumeCount').textContent = apps.length;
  const container = document.getElementById('resumesList');
  
  if (!apps.length) {
    container.innerHTML = `<div class="empty-msg"><div class="icon">📥</div><p>No matching resumes yet.<br>Make sure you have jobs posted and candidates apply.</p></div>`;
    return;
  }
  
  container.innerHTML = apps.map(a => `
    <div class="resume-item">
      <div class="resume-item-header">
        <div>
          <div class="applicant-name">${a.user_name}</div>
          <div class="applicant-job">Applied for: <b>${a.job_title}</b> · ${formatDate(a.applied_at)}</div>
          <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px">
            ${(a.user_skills||[]).map(s => `<span class="tag">${s}</span>`).join('')}
          </div>
        </div>
        <span class="status-badge status-${a.status}">${statusLabel(a.status)}</span>
      </div>
      ${a.feedback ? `<div class="feedback-box">💬 <b>Your Feedback:</b> ${a.feedback}</div>` : ''}
      <div class="resume-item-actions" style="margin-top:14px">
        <a href="/static/uploads/${a.resume}" target="_blank" class="btn-outline">📄 View Resume</a>
        <button class="btn-primary" onclick="openFeedbackModal('${a.id}', '${a.user_name}')">💬 Give Feedback</button>
      </div>
    </div>
  `).join('');
}

function openFeedbackModal(appId, userName) {
  currentFeedbackAppId = appId;
  document.getElementById('feedbackContent').innerHTML = `
    <div class="feedback-form">
      <h3>Give Feedback</h3>
      <p style="color:var(--text2);font-size:14px;margin-bottom:16px">Applicant: <b>${userName}</b></p>
      <div class="form-group">
        <label>Decision</label>
        <select id="fbStatus">
          <option value="pending">Pending Review</option>
          <option value="shortlisted">✅ Shortlisted</option>
          <option value="interview">📅 Invited for Interview</option>
          <option value="rejected">❌ Not Selected</option>
        </select>
      </div>
      <div class="form-group">
        <label>Feedback Message</label>
        <textarea id="fbMessage" rows="4" placeholder="Write your feedback to the candidate..."></textarea>
      </div>
      <button class="btn-primary" onclick="submitFeedback()">Send Feedback</button>
      <div id="fbMsg" class="alert" style="display:none;margin-top:12px"></div>
    </div>
  `;
  document.getElementById('feedbackModal').classList.add('open');
}

function closeFeedbackModal(e) {
  if (!e || e.target === document.getElementById('feedbackModal')) {
    document.getElementById('feedbackModal').classList.remove('open');
  }
}

async function submitFeedback() {
  const status = document.getElementById('fbStatus').value;
  const feedback = document.getElementById('fbMessage').value.trim();
  
  if (!feedback) { showAlert('fbMsg', 'Please write feedback!', 'alert-error'); return; }
  
  const res = await fetch('/api/sh/feedback', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ app_id: currentFeedbackAppId, status, feedback })
  });
  const data = await res.json();
  if (data.success) {
    showAlert('fbMsg', '✅ Feedback sent!', 'alert-success');
    setTimeout(() => {
      document.getElementById('feedbackModal').classList.remove('open');
      loadSHResumes();
    }, 1200);
  } else {
    showAlert('fbMsg', '❌ Error sending feedback.', 'alert-error');
  }
}

// ─── UTILS ─────────────────────────────
function showAlert(id, msg, cls = 'alert-error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert ${cls}`;
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => { if (el.textContent === msg) el.style.display = 'none'; }, 4000);
}
function hideAlert(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}
function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-PK', { day:'numeric', month:'short', year:'numeric' });
}
function statusLabel(s) {
  return { pending:'⏳ Pending', shortlisted:'✅ Shortlisted', interview:'📅 Interview', rejected:'❌ Not Selected' }[s] || s;
}
