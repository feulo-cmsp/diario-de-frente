import React, { useState, useEffect } from 'react';
import { Search, UserPlus, FileText, LogOut, User, Calendar, Phone, Mail, MapPin } from 'lucide-react';

// Detectar automaticamente o host do backend
const getApiUrl = () => {
  const hostname = window.location.hostname;
  const port = window.location.port;
  
  // Se estiver acessando via IP ou hostname específico
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return `http://${hostname}:5000`;
  }
  
  // Default para desenvolvimento local
  return 'http://localhost:5000';
};

const API_URL = getApiUrl();

export default function SistemaAtendimento() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedAtendido, setSelectedAtendido] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [showNovoAtendido, setShowNovoAtendido] = useState(false);
  const [showNovoAtendimento, setShowNovoAtendimento] = useState(false);
  const [novoAtendido, setNovoAtendido] = useState({
    cpf: '', nome: '', telefone: '', email: '', endereco: ''
  });
  const [novoAtendimento, setNovoAtendimento] = useState({
    tipo_atendimento: '', descricao: '', status: 'em_andamento', observacoes: ''
  });

  useEffect(() => {
    checkAuth();
    window.addEventListener('message', handleAuthMessage);
    return () => window.removeEventListener('message', handleAuthMessage);
  }, []);

  const handleAuthMessage = (event) => {
    // Aceitar mensagens do backend (mesmo origin com porta 5000)
    const expectedOrigin = `http://${window.location.hostname}:5000`;
    if (event.origin === expectedOrigin && event.data.type === 'auth_success') {
      checkAuth();
    }
  };

  const checkAuth = async () => {
    try {
      const res = await fetch(`${API_URL}/auth/me`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data) {
          setUser(data);
        }
      }
    } catch (err) {
      console.error('Erro ao verificar autenticação:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = () => {
    window.open(`${API_URL}/auth/login`, 'Login com Google', 'width=500,height=600');
  };

  const handleLogout = async () => {
    await fetch(`${API_URL}/auth/logout`, { method: 'POST', credentials: 'include' });
    setUser(null);
    setSelectedAtendido(null);
    setHistorico([]);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    try {
      const res = await fetch(`${API_URL}/api/atendidos/search?q=${encodeURIComponent(searchQuery)}`, {
        credentials: 'include'
      });
      const data = await res.json();
      setSearchResults(data);
    } catch (err) {
      alert('Erro ao buscar atendidos');
    }
  };

  const selectAtendido = async (atendido) => {
    setSelectedAtendido(atendido);
    setSearchResults([]);
    setSearchQuery('');
    
    try {
      const res = await fetch(`${API_URL}/api/atendimentos/atendido/${atendido.id}`, {
        credentials: 'include'
      });
      const data = await res.json();
      setHistorico(data);
    } catch (err) {
      alert('Erro ao buscar histórico');
    }
  };

  const handleCreateAtendido = async () => {
    if (!novoAtendido.cpf || !novoAtendido.nome) {
      alert('CPF e Nome são obrigatórios');
      return;
    }
    
    try {
      const res = await fetch(`${API_URL}/api/atendidos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(novoAtendido)
      });
      
      if (res.ok) {
        const data = await res.json();
        selectAtendido(data);
        setShowNovoAtendido(false);
        setNovoAtendido({ cpf: '', nome: '', telefone: '', email: '', endereco: '' });
      } else {
        const err = await res.json();
        alert(err.error || 'Erro ao cadastrar atendido');
      }
    } catch (err) {
      alert('Erro ao cadastrar atendido');
    }
  };

  const handleCreateAtendimento = async () => {
    if (!novoAtendimento.tipo_atendimento || !novoAtendimento.descricao) {
      alert('Tipo e Descrição são obrigatórios');
      return;
    }
    
    try {
      const res = await fetch(`${API_URL}/api/atendimentos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ...novoAtendimento, atendido_id: selectedAtendido.id })
      });
      
      if (res.ok) {
        alert('Atendimento cadastrado com sucesso!');
        setShowNovoAtendimento(false);
        setNovoAtendimento({ tipo_atendimento: '', descricao: '', status: 'em_andamento', observacoes: '' });
        selectAtendido(selectedAtendido);
      }
    } catch (err) {
      alert('Erro ao cadastrar atendimento');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-xl text-indigo-600">Carregando...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full">
          <h1 className="text-3xl font-bold text-gray-800 mb-2 text-center">Sistema de Atendimento</h1>
          <p className="text-gray-600 mb-6 text-center">Assistência Jurídica Gratuita</p>
          <button
            onClick={handleLogin}
            className="w-full bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700 transition font-medium"
          >
            Entrar com Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Sistema de Atendimento</h1>
            <p className="text-sm text-gray-500">Assistência Jurídica</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm font-medium text-gray-800">{user.nome}</div>
              <div className="text-xs text-gray-500">{user.email}</div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-gray-600 hover:text-red-600 transition"
              title="Sair"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="bg-white rounded-xl shadow-md p-6 mb-6">
          <div className="flex gap-4 mb-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Buscar por CPF ou nome..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                className="w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={handleSearch}
              className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
            >
              Buscar
            </button>
            <button
              onClick={() => setShowNovoAtendido(true)}
              className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center gap-2"
            >
              <UserPlus size={20} />
              Novo Atendido
            </button>
          </div>

          {searchResults.length > 0 && (
            <div className="border rounded-lg mt-4">
              {searchResults.map((atendido) => (
                <div
                  key={atendido.id}
                  onClick={() => selectAtendido(atendido)}
                  className="p-4 hover:bg-gray-50 cursor-pointer border-b last:border-b-0 transition"
                >
                  <div className="font-medium text-gray-800">{atendido.nome}</div>
                  <div className="text-sm text-gray-500">CPF: {atendido.cpf}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedAtendido && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 bg-white rounded-xl shadow-md p-6">
              <div className="flex items-center gap-3 mb-4">
                <User className="text-indigo-600" size={24} />
                <h2 className="text-xl font-bold text-gray-800">Dados do Atendido</h2>
              </div>
              <div className="space-y-3">
                <div>
                  <div className="text-sm font-medium text-gray-500">Nome</div>
                  <div className="text-gray-800">{selectedAtendido.nome}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-500">CPF</div>
                  <div className="text-gray-800">{selectedAtendido.cpf}</div>
                </div>
                {selectedAtendido.telefone && (
                  <div className="flex items-center gap-2">
                    <Phone size={16} className="text-gray-500" />
                    <div className="text-gray-800">{selectedAtendido.telefone}</div>
                  </div>
                )}
                {selectedAtendido.email && (
                  <div className="flex items-center gap-2">
                    <Mail size={16} className="text-gray-500" />
                    <div className="text-gray-800">{selectedAtendido.email}</div>
                  </div>
                )}
                {selectedAtendido.endereco && (
                  <div className="flex items-start gap-2">
                    <MapPin size={16} className="text-gray-500 mt-1" />
                    <div className="text-gray-800">{selectedAtendido.endereco}</div>
                  </div>
                )}
              </div>
              <button
                onClick={() => setShowNovoAtendimento(true)}
                className="w-full mt-6 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition flex items-center justify-center gap-2"
              >
                <FileText size={20} />
                Novo Atendimento
              </button>
            </div>

            <div className="lg:col-span-2 bg-white rounded-xl shadow-md p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4">Histórico de Atendimentos</h2>
              {historico.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Nenhum atendimento registrado</p>
              ) : (
                <div className="space-y-4">
                  {historico.map((atend) => (
                    <div key={atend.id} className="border rounded-lg p-4 hover:shadow-md transition">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="font-medium text-gray-800">{atend.tipo_atendimento}</div>
                          <div className="text-sm text-gray-500 flex items-center gap-2 mt-1">
                            <Calendar size={14} />
                            {new Date(atend.data_atendimento).toLocaleString('pt-BR')}
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          atend.status === 'concluido' ? 'bg-green-100 text-green-800' :
                          atend.status === 'em_andamento' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {atend.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-gray-700 mb-2">{atend.descricao}</p>
                      {atend.observacoes && (
                        <p className="text-sm text-gray-500 italic">Obs: {atend.observacoes}</p>
                      )}
                      <div className="text-xs text-gray-400 mt-2">
                        Atendido por: {atend.voluntario.nome}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {showNovoAtendido && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Novo Atendido</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">CPF *</label>
                  <input
                    type="text"
                    value={novoAtendido.cpf}
                    onChange={(e) => setNovoAtendido({...novoAtendido, cpf: e.target.value})}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nome *</label>
                  <input
                    type="text"
                    value={novoAtendido.nome}
                    onChange={(e) => setNovoAtendido({...novoAtendido, nome: e.target.value})}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
                  <input
                    type="text"
                    value={novoAtendido.telefone}
                    onChange={(e) => setNovoAtendido({...novoAtendido, telefone: e.target.value})}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={novoAtendido.email}
                    onChange={(e) => setNovoAtendido({...novoAtendido, email: e.target.value})}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Endereço</label>
                <textarea
                  value={novoAtendido.endereco}
                  onChange={(e) => setNovoAtendido({...novoAtendido, endereco: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  rows="3"
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowNovoAtendido(false)}
                  className="px-6 py-2 border rounded-lg hover:bg-gray-50 transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreateAtendido}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
                >
                  Cadastrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showNovoAtendimento && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Novo Atendimento</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Atendimento *</label>
                <input
                  type="text"
                  value={novoAtendimento.tipo_atendimento}
                  onChange={(e) => setNovoAtendimento({...novoAtendimento, tipo_atendimento: e.target.value})}
                  placeholder="Ex: Consulta inicial, Orientação, etc."
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descrição *</label>
                <textarea
                  value={novoAtendimento.descricao}
                  onChange={(e) => setNovoAtendimento({...novoAtendimento, descricao: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  rows="4"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={novoAtendimento.status}
                  onChange={(e) => setNovoAtendimento({...novoAtendimento, status: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="em_andamento">Em Andamento</option>
                  <option value="concluido">Concluído</option>
                  <option value="aguardando">Aguardando</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Observações</label>
                <textarea
                  value={novoAtendimento.observacoes}
                  onChange={(e) => setNovoAtendimento({...novoAtendimento, observacoes: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  rows="3"
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowNovoAtendimento(false)}
                  className="px-6 py-2 border rounded-lg hover:bg-gray-50 transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreateAtendimento}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
                >
                  Cadastrar Atendimento
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}