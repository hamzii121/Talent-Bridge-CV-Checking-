from flask import Flask, render_template, request, jsonify, session, redirect, url_for, send_from_directory
import json, os, uuid
from datetime import datetime
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = 'talentbridge_secret_2024'
app.config['UPLOAD_FOLDER'] = 'static/uploads'
app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024  # 5MB

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

DB_FILE = 'database.json'

# ─── DB HELPERS ────────────────────────────────────────────────
def load_db():
    if not os.path.exists(DB_FILE):
        db = {'users': {}, 'software_houses': {}, 'applications': {}, 'jobs': {}}
        save_db(db)
    with open(DB_FILE) as f:
        return json.load(f)

def save_db(db):
    with open(DB_FILE, 'w') as f:
        json.dump(db, f, indent=2)

# ─── AUTH ROUTES ───────────────────────────────────────────────
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    db = load_db()
    role = data.get('role')  # 'user' or 'software_house'
    email = data.get('email', '').lower().strip()

    # Check email exists across both tables
    all_emails = [v['email'] for v in db['users'].values()] + \
                 [v['email'] for v in db['software_houses'].values()]
    if email in all_emails:
        return jsonify({'success': False, 'message': 'Email already registered!'})

    uid = str(uuid.uuid4())
    hashed_pw = generate_password_hash(data['password'])

    if role == 'user':
        db['users'][uid] = {
            'id': uid, 'name': data['name'], 'email': email,
            'password': hashed_pw, 'role': 'user',
            'resume': None, 'resume_filename': None,
            'skills': data.get('skills', []),
            'created_at': datetime.now().isoformat()
        }
    else:
        db['software_houses'][uid] = {
            'id': uid, 'name': data['name'], 'email': email,
            'password': hashed_pw, 'role': 'software_house',
            'description': '', 'employees': '', 'founded': '',
            'expertise': [], 'location': '', 'contact': '',
            'website': '', 'logo': None,
            'jobs': [],
            'created_at': datetime.now().isoformat()
        }

    save_db(db)
    return jsonify({'success': True, 'message': 'Registered successfully!'})

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    db = load_db()
    email = data.get('email', '').lower().strip()
    password = data.get('password', '')

    # Search users
    for uid, u in db['users'].items():
        if u['email'] == email and check_password_hash(u['password'], password):
            session['uid'] = uid
            session['role'] = 'user'
            session['name'] = u['name']
            return jsonify({'success': True, 'role': 'user'})

    # Search software houses
    for uid, sh in db['software_houses'].items():
        if sh['email'] == email and check_password_hash(sh['password'], password):
            session['uid'] = uid
            session['role'] = 'software_house'
            session['name'] = sh['name']
            return jsonify({'success': True, 'role': 'software_house'})

    return jsonify({'success': False, 'message': 'Invalid email or password!'})

@app.route('/api/logout')
def logout():
    session.clear()
    return jsonify({'success': True})

@app.route('/api/me')
def me():
    if 'uid' not in session:
        return jsonify({'logged_in': False})
    return jsonify({'logged_in': True, 'role': session['role'], 'name': session['name'], 'uid': session['uid']})

# ─── USER ROUTES ───────────────────────────────────────────────
@app.route('/api/user/profile', methods=['GET'])
def get_user_profile():
    if session.get('role') != 'user':
        return jsonify({'success': False})
    db = load_db()
    u = db['users'][session['uid']].copy()
    u.pop('password', None)
    return jsonify({'success': True, 'user': u})

@app.route('/api/user/update', methods=['POST'])
def update_user():
    if session.get('role') != 'user':
        return jsonify({'success': False})
    db = load_db()
    data = request.json
    u = db['users'][session['uid']]
    u['name'] = data.get('name', u['name'])
    u['skills'] = data.get('skills', u['skills'])
    save_db(db)
    return jsonify({'success': True})

@app.route('/api/user/upload_resume', methods=['POST'])
def upload_resume():
    if session.get('role') != 'user':
        return jsonify({'success': False})
    if 'resume' not in request.files:
        return jsonify({'success': False, 'message': 'No file'})
    file = request.files['resume']
    if file.filename == '':
        return jsonify({'success': False, 'message': 'No file selected'})
    if not file.filename.lower().endswith('.pdf'):
        return jsonify({'success': False, 'message': 'Only PDF allowed'})
    
    uid = session['uid']
    filename = f"resume_{uid}.pdf"
    file.save(os.path.join(app.config['UPLOAD_FOLDER'], filename))
    
    db = load_db()
    db['users'][uid]['resume'] = filename
    db['users'][uid]['resume_filename'] = secure_filename(file.filename)
    save_db(db)
    return jsonify({'success': True, 'filename': filename})

@app.route('/api/software_houses', methods=['GET'])
def get_software_houses():
    db = load_db()
    result = []
    for uid, sh in db['software_houses'].items():
        sh_copy = sh.copy()
        sh_copy.pop('password', None)
        sh_copy.pop('email', None)
        result.append(sh_copy)
    return jsonify({'success': True, 'software_houses': result})

@app.route('/api/user/apply', methods=['POST'])
def apply_to_job():
    if session.get('role') != 'user':
        return jsonify({'success': False, 'message': 'Login required'})
    
    db = load_db()
    uid = session['uid']
    user = db['users'][uid]
    
    if not user.get('resume'):
        return jsonify({'success': False, 'message': 'Please upload your resume first!'})
    
    data = request.json
    sh_id = data.get('sh_id')
    job_title = data.get('job_title')
    
    if sh_id not in db['software_houses']:
        return jsonify({'success': False, 'message': 'Software house not found'})
    
    sh = db['software_houses'][sh_id]
    
    # ─── SMART FILTERING: only forward if user skill matches job ───
    user_skills = [s.lower() for s in user.get('skills', [])]
    job_title_lower = job_title.lower()
    
    # Check if user has any relevant skill for this job
    skill_match = any(skill in job_title_lower or job_title_lower in skill for skill in user_skills)
    
    # Also check job keywords
    if not skill_match:
        for skill in user_skills:
            # partial match
            skill_words = skill.split()
            for sw in skill_words:
                if len(sw) > 3 and sw in job_title_lower:
                    skill_match = True
                    break

    # Check duplicate application
    app_key = f"{uid}_{sh_id}_{job_title}"
    if app_key in db['applications']:
        return jsonify({'success': False, 'message': 'Already applied for this job!'})

    app_id = str(uuid.uuid4())
    db['applications'][app_id] = {
        'id': app_id,
        'app_key': app_key,
        'user_id': uid,
        'user_name': user['name'],
        'sh_id': sh_id,
        'sh_name': sh['name'],
        'job_title': job_title,
        'resume': user['resume'],
        'resume_filename': user.get('resume_filename', 'resume.pdf'),
        'user_skills': user.get('skills', []),
        'skill_match': skill_match,  # KEY: this determines visibility
        'status': 'pending',
        'feedback': '',
        'applied_at': datetime.now().isoformat()
    }
    db['applications'][app_key] = app_id  # For duplicate check
    save_db(db)
    
    if skill_match:
        return jsonify({'success': True, 'message': f'Applied successfully! Your resume has been sent to {sh["name"]}.'})
    else:
        return jsonify({'success': True, 'message': f'Applied! Note: Your current skills may not fully match this role. Software house will only see matching resumes.'})

@app.route('/api/user/my_applications', methods=['GET'])
def my_applications():
    if session.get('role') != 'user':
        return jsonify({'success': False})
    uid = session['uid']
    db = load_db()
    apps = [v for v in db['applications'].values() 
            if isinstance(v, dict) and v.get('user_id') == uid]
    return jsonify({'success': True, 'applications': apps})

# ─── SOFTWARE HOUSE ROUTES ─────────────────────────────────────
@app.route('/api/sh/profile', methods=['GET'])
def get_sh_profile():
    if session.get('role') != 'software_house':
        return jsonify({'success': False})
    db = load_db()
    sh = db['software_houses'][session['uid']].copy()
    sh.pop('password', None)
    return jsonify({'success': True, 'sh': sh})

@app.route('/api/sh/update', methods=['POST'])
def update_sh():
    if session.get('role') != 'software_house':
        return jsonify({'success': False})
    db = load_db()
    data = request.json
    sh = db['software_houses'][session['uid']]
    for field in ['name', 'description', 'employees', 'founded', 'expertise', 'location', 'contact', 'website']:
        if field in data:
            sh[field] = data[field]
    save_db(db)
    return jsonify({'success': True})

@app.route('/api/sh/jobs', methods=['GET', 'POST', 'DELETE'])
def sh_jobs():
    if session.get('role') != 'software_house':
        return jsonify({'success': False})
    db = load_db()
    sh = db['software_houses'][session['uid']]
    
    if request.method == 'GET':
        return jsonify({'success': True, 'jobs': sh.get('jobs', [])})
    
    if request.method == 'POST':
        data = request.json
        job = {
            'id': str(uuid.uuid4()),
            'title': data['title'],
            'description': data.get('description', ''),
            'requirements': data.get('requirements', ''),
            'type': data.get('type', 'Full-time'),
            'posted_at': datetime.now().isoformat()
        }
        sh.setdefault('jobs', []).append(job)
        save_db(db)
        return jsonify({'success': True, 'job': job})
    
    if request.method == 'DELETE':
        job_id = request.json.get('job_id')
        sh['jobs'] = [j for j in sh.get('jobs', []) if j['id'] != job_id]
        save_db(db)
        return jsonify({'success': True})

@app.route('/api/sh/applications', methods=['GET'])
def sh_applications():
    if session.get('role') != 'software_house':
        return jsonify({'success': False})
    uid = session['uid']
    db = load_db()
    # Only show MATCHING resumes to software house
    apps = [v for v in db['applications'].values() 
            if isinstance(v, dict) and v.get('sh_id') == uid and v.get('skill_match') == True]
    return jsonify({'success': True, 'applications': apps})

@app.route('/api/sh/feedback', methods=['POST'])
def give_feedback():
    if session.get('role') != 'software_house':
        return jsonify({'success': False})
    db = load_db()
    data = request.json
    app_id = data.get('app_id')
    
    if app_id not in db['applications'] or not isinstance(db['applications'][app_id], dict):
        return jsonify({'success': False, 'message': 'Application not found'})
    
    app_data = db['applications'][app_id]
    if app_data.get('sh_id') != session['uid']:
        return jsonify({'success': False, 'message': 'Unauthorized'})
    
    app_data['feedback'] = data.get('feedback', '')
    app_data['status'] = data.get('status', 'pending')
    save_db(db)
    return jsonify({'success': True})

@app.route('/static/uploads/<filename>')
def serve_resume(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
