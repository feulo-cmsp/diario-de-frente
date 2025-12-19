from flask import Flask, request, jsonify, session, make_response
from flask_cors import CORS, cross_origin
from flask_sqlalchemy import SQLAlchemy
from authlib.integrations.flask_client import OAuth
from functools import wraps
from datetime import datetime
import os

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key-change-in-production')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'mysql+pymysql://user:password@db:3306/atendimento_db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Configuração de sessão
app.config['SESSION_COOKIE_SAMESITE'] = 'None'  # Necessário para cross-origin
app.config['SESSION_COOKIE_SECURE'] = False  # True em produção com HTTPS
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_DOMAIN'] = None
app.config['PERMANENT_SESSION_LIFETIME'] = 86400  # 24 horas

# Configuração OAuth2 Google
app.config['GOOGLE_CLIENT_ID'] = os.environ.get('GOOGLE_CLIENT_ID')
app.config['GOOGLE_CLIENT_SECRET'] = os.environ.get('GOOGLE_CLIENT_SECRET')

db = SQLAlchemy(app)
oauth = OAuth(app)

# Obter origins permitidas do ambiente
allowed_origins = os.environ.get('ALLOWED_ORIGINS', 'http://localhost:3000').split(',')
allowed_origins = [origin.strip() for origin in allowed_origins]  # Remove espaços

# Configuração CORS mais permissiva
CORS(app, 
     resources={r"/*": {
         "origins": allowed_origins,
         "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
         "allow_headers": ["Content-Type", "Authorization", "X-Requested-With"],
         "supports_credentials": True,
         "expose_headers": ["Content-Type"],
         "max_age": 3600
     }})

# Adicionar headers CORS manualmente em todas as respostas
@app.after_request
def after_request(response):
    origin = request.headers.get('Origin')
    if origin in allowed_origins:
        response.headers.add('Access-Control-Allow-Origin', origin)
        response.headers.add('Access-Control-Allow-Credentials', 'true')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With')
        response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    return response

# Configurar Google OAuth
google = oauth.register(
    name='google',
    client_id=app.config['GOOGLE_CLIENT_ID'],
    client_secret=app.config['GOOGLE_CLIENT_SECRET'],
    server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
    client_kwargs={'scope': 'openid email profile'}
)

# Models
class Voluntario(db.Model):
    __tablename__ = 'voluntarios'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False)
    nome = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    atendimentos = db.relationship('Atendimento', backref='voluntario', lazy=True)

class Atendido(db.Model):
    __tablename__ = 'atendidos'
    id = db.Column(db.Integer, primary_key=True)
    cpf = db.Column(db.String(11), unique=True, nullable=False, index=True)
    nome = db.Column(db.String(255), nullable=False, index=True)
    telefone = db.Column(db.String(20))
    email = db.Column(db.String(255))
    endereco = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    atendimentos = db.relationship('Atendimento', backref='atendido', lazy=True)

class Atendimento(db.Model):
    __tablename__ = 'atendimentos'
    id = db.Column(db.Integer, primary_key=True)
    atendido_id = db.Column(db.Integer, db.ForeignKey('atendidos.id'), nullable=False)
    voluntario_id = db.Column(db.Integer, db.ForeignKey('voluntarios.id'), nullable=False)
    tipo_atendimento = db.Column(db.String(100), nullable=False)
    descricao = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(50), default='em_andamento')
    data_atendimento = db.Column(db.DateTime, default=datetime.utcnow)
    observacoes = db.Column(db.Text)

# Decorador para verificar autenticação
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user' not in session:
            return jsonify({'error': 'Não autenticado'}), 401
        return f(*args, **kwargs)
    return decorated_function

# Handler para requisições OPTIONS (CORS preflight)
@app.route('/<path:path>', methods=['OPTIONS'])
def handle_options(path):
    response = make_response('', 204)
    origin = request.headers.get('Origin')
    if origin in allowed_origins:
        response.headers.add('Access-Control-Allow-Origin', origin)
        response.headers.add('Access-Control-Allow-Credentials', 'true')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With')
        response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
        response.headers.add('Access-Control-Max-Age', '3600')
    return response

# Rotas de autenticação
@app.route('/auth/login')
def login():
    # Obter o redirect URI do ambiente ou construir baseado no host
    base_url = os.environ.get('BASE_URL', 'http://localhost:5000')
    redirect_uri = f'{base_url}/auth/callback'
    return google.authorize_redirect(redirect_uri)

@app.route('/auth/callback')
def callback():
    token = google.authorize_access_token()
    user_info = token.get('userinfo')
    
    # Criar ou atualizar voluntário
    voluntario = Voluntario.query.filter_by(email=user_info['email']).first()
    if not voluntario:
        voluntario = Voluntario(
            email=user_info['email'],
            nome=user_info.get('name', user_info['email'])
        )
        db.session.add(voluntario)
        db.session.commit()
    
    session['user'] = {
        'id': voluntario.id,
        'email': voluntario.email,
        'nome': voluntario.nome
    }
    
    # Obter a origem do frontend
    frontend_url = os.environ.get('FRONTEND_URL', 'http://localhost:3000')
    
    return f'''
        <script>
            window.opener.postMessage({{type: 'auth_success'}}, '{frontend_url}');
            window.close();
        </script>
    '''

@app.route('/auth/logout', methods=['POST'])
@login_required
def logout():
    session.pop('user', None)
    return jsonify({'message': 'Logout realizado com sucesso'}), 200

@app.route('/auth/me')
def get_current_user():
    if 'user' in session:
        return jsonify(session['user']), 200
    return jsonify(None), 200

# Rotas de Atendidos
@app.route('/api/atendidos/search', methods=['GET'])
@login_required
def search_atendidos():
    query = request.args.get('q', '').strip()
    
    if not query:
        return jsonify([]), 200
    
    # Busca por CPF ou nome
    if query.isdigit():
        atendidos = Atendido.query.filter(Atendido.cpf.like(f'%{query}%')).all()
    else:
        atendidos = Atendido.query.filter(Atendido.nome.ilike(f'%{query}%')).all()
    
    return jsonify([{
        'id': a.id,
        'cpf': a.cpf,
        'nome': a.nome,
        'telefone': a.telefone,
        'email': a.email,
        'endereco': a.endereco
    } for a in atendidos]), 200

@app.route('/api/atendidos', methods=['POST'])
@login_required
def create_atendido():
    data = request.json
    
    # Verificar se CPF já existe
    if Atendido.query.filter_by(cpf=data['cpf']).first():
        return jsonify({'error': 'CPF já cadastrado'}), 400
    
    atendido = Atendido(
        cpf=data['cpf'],
        nome=data['nome'],
        telefone=data.get('telefone'),
        email=data.get('email'),
        endereco=data.get('endereco')
    )
    
    db.session.add(atendido)
    db.session.commit()
    
    return jsonify({
        'id': atendido.id,
        'cpf': atendido.cpf,
        'nome': atendido.nome,
        'telefone': atendido.telefone,
        'email': atendido.email,
        'endereco': atendido.endereco
    }), 201

@app.route('/api/atendidos/<int:atendido_id>', methods=['GET'])
@login_required
def get_atendido(atendido_id):
    atendido = Atendido.query.get_or_404(atendido_id)
    return jsonify({
        'id': atendido.id,
        'cpf': atendido.cpf,
        'nome': atendido.nome,
        'telefone': atendido.telefone,
        'email': atendido.email,
        'endereco': atendido.endereco
    }), 200

# Rotas de Atendimentos
@app.route('/api/atendimentos', methods=['POST'])
@login_required
def create_atendimento():
    data = request.json
    
    atendimento = Atendimento(
        atendido_id=data['atendido_id'],
        voluntario_id=session['user']['id'],
        tipo_atendimento=data['tipo_atendimento'],
        descricao=data['descricao'],
        status=data.get('status', 'em_andamento'),
        observacoes=data.get('observacoes')
    )
    
    db.session.add(atendimento)
    db.session.commit()
    
    return jsonify({
        'id': atendimento.id,
        'message': 'Atendimento cadastrado com sucesso'
    }), 201

@app.route('/api/atendimentos/atendido/<int:atendido_id>', methods=['GET'])
@login_required
def get_atendimentos_by_atendido(atendido_id):
    atendimentos = Atendimento.query.filter_by(atendido_id=atendido_id).order_by(Atendimento.data_atendimento.desc()).all()
    
    return jsonify([{
        'id': a.id,
        'tipo_atendimento': a.tipo_atendimento,
        'descricao': a.descricao,
        'status': a.status,
        'data_atendimento': a.data_atendimento.isoformat(),
        'observacoes': a.observacoes,
        'voluntario': {
            'nome': a.voluntario.nome,
            'email': a.voluntario.email
        }
    } for a in atendimentos]), 200

@app.route('/api/atendimentos/<int:atendimento_id>', methods=['PUT'])
@login_required
def update_atendimento(atendimento_id):
    atendimento = Atendimento.query.get_or_404(atendimento_id)
    data = request.json
    
    if 'tipo_atendimento' in data:
        atendimento.tipo_atendimento = data['tipo_atendimento']
    if 'descricao' in data:
        atendimento.descricao = data['descricao']
    if 'status' in data:
        atendimento.status = data['status']
    if 'observacoes' in data:
        atendimento.observacoes = data['observacoes']
    
    db.session.commit()
    
    return jsonify({'message': 'Atendimento atualizado com sucesso'}), 200

# Inicialização do banco
@app.route('/init-db', methods=['POST'])
def init_db():
    db.create_all()
    return jsonify({'message': 'Database initialized'}), 200

# Rota de teste
@app.route('/health')
def health():
    return jsonify({
        'status': 'ok',
        'google_client_configured': bool(app.config.get('GOOGLE_CLIENT_ID')),
        'database': 'connected',
        'allowed_origins': allowed_origins,
        'base_url': os.environ.get('BASE_URL', 'not configured'),
        'frontend_url': os.environ.get('FRONTEND_URL', 'not configured')
    }), 200

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)