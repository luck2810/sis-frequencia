// SIS FREQUÊNCIA — servidor (Node 22+, sem dependências externas; SQLite embutido)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(process.env.DB||path.join(__dirname,'sis.db'));
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,nome TEXT,hash TEXT NOT NULL,role TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),exp INTEGER);
CREATE TABLE IF NOT EXISTS unidades(id INTEGER PRIMARY KEY,nome TEXT UNIQUE NOT NULL,uf TEXT,ativo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS modalidades(id INTEGER PRIMARY KEY,nome TEXT UNIQUE NOT NULL,ativo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS turmas(id INTEGER PRIMARY KEY,nome TEXT NOT NULL,unidade_id INTEGER REFERENCES unidades(id),modalidade_id INTEGER REFERENCES modalidades(id),descricao TEXT,professor TEXT,publica INTEGER DEFAULT 0,situacao TEXT DEFAULT 'Ativa');
CREATE TABLE IF NOT EXISTS pessoas(id INTEGER PRIMARY KEY,nome TEXT NOT NULL,cpf TEXT UNIQUE,nasc TEXT,tel TEXT,email TEXT,endereco TEXT,funcoes TEXT,unidade_id INTEGER REFERENCES unidades(id),ativo INTEGER DEFAULT 1,criado TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS matriculas(id INTEGER PRIMARY KEY,pessoa_id INTEGER NOT NULL REFERENCES pessoas(id),turma_id INTEGER NOT NULL REFERENCES turmas(id),data TEXT,status TEXT DEFAULT 'Ativa');
CREATE TABLE IF NOT EXISTS atividades(id INTEGER PRIMARY KEY,nome TEXT NOT NULL,tipo TEXT,data TEXT,hora TEXT,turma_id INTEGER REFERENCES turmas(id),professor TEXT);
CREATE TABLE IF NOT EXISTS frequencia(atividade_id INTEGER REFERENCES atividades(id),pessoa_id INTEGER REFERENCES pessoas(id),status TEXT,PRIMARY KEY(atividade_id,pessoa_id));
CREATE TABLE IF NOT EXISTS site(page TEXT PRIMARY KEY,draft TEXT,published TEXT);
CREATE TABLE IF NOT EXISTS site_versions(id INTEGER PRIMARY KEY,page TEXT,content TEXT,criado TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS arquivos(id INTEGER PRIMARY KEY,nome TEXT,versao TEXT,descricao TEXT,arquivo TEXT,criado TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS imagens(id INTEGER PRIMARY KEY,nome TEXT,mime TEXT,arquivo TEXT,criado TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,usuario TEXT,acao TEXT,criado TEXT DEFAULT CURRENT_TIMESTAMP);`);
try{db.exec('ALTER TABLE matriculas ADD COLUMN data_fim TEXT')}catch{}
try{db.exec('ALTER TABLE users ADD COLUMN pessoa_id INTEGER')}catch{}
try{db.exec('ALTER TABLE pessoas ADD COLUMN responsavel TEXT')}catch{}
const q=(s,...a)=>db.prepare(s).all(...a), one=(s,...a)=>db.prepare(s).get(...a), run=(s,...a)=>db.prepare(s).run(...a);
const PROV=' (texto provisório — editável no Painel)';
const DEF={geral:{logo:'SIS FREQUÊNCIA',nav_home:'Home',nav_turmas:'Turmas',nav_quem:'Quem Somos',nav_contato:'Contato',logo_img:'',rodape:'© SIS FREQUÊNCIA. Todos os direitos reservados.'},
home:{titulo:'SIS FREQUÊNCIA',frase:'Organização, acompanhamento e gestão de atividades em um só lugar.',imagem:'',sobre:'Sistema de gestão de turmas, matrículas e frequência.'+PROV},
quem:{titulo:'Quem Somos',foto:'',apresentacao:'Apresentação da organização.'+PROV,historia:'História do projeto.'+PROV,missao:'Missão.'+PROV,visao:'Visão.'+PROV,valores:'Valores.'+PROV},
contato:{titulo:'Contato',email:'',telefone:'',endereco:'Informe os dados de contato no Painel.'}};
for(const p in DEF)if(!one('SELECT 1 FROM site WHERE page=?',p)){const j=JSON.stringify(DEF[p]);run('INSERT INTO site VALUES(?,?,?)',p,j,j)}
for(const p in DEF){const r=one('SELECT draft,published FROM site WHERE page=?',p),f=j=>{const o=JSON.parse(j);for(const k in DEF[p])if(!(k in o))o[k]=DEF[p][k];return JSON.stringify(o)};run('UPDATE site SET draft=?,published=? WHERE page=?',f(r.draft),f(r.published),p)}
if(!one('SELECT 1 FROM unidades')){run("INSERT INTO unidades(nome,uf) VALUES('São Bento do Sul','SC'),('Piên','PR')");run("INSERT INTO modalidades(nome) VALUES('Voleibol'),('Futsal'),('Vôlei de praia')");
 for(const n of 'ABCD')run('INSERT INTO turmas(nome,unidade_id,modalidade_id,publica) VALUES(?,1,1,0)','Turma '+n)}
const hash=(p,s=crypto.randomBytes(16).toString('hex'))=>s+':'+crypto.scryptSync(p,s,64).toString('hex');
const check=(p,h)=>{const [s,x]=h.split(':');return crypto.timingSafeEqual(Buffer.from(hash(p,s).split(':')[1],'hex'),Buffer.from(x,'hex'))};
if(process.argv[2]==='criar-admin'){const [,,,e,p]=process.argv;if(!e||!p||p.length<8){console.log('Uso: node server.js criar-admin email senha(8+)');process.exit(1)}
 run("INSERT OR REPLACE INTO users(email,nome,hash,role) VALUES(?,?,?,'admin')",e,'Administrador',hash(p));console.log('Administrador criado:',e);process.exit(0)}
const RL={};const limited=(req,n,tag)=>{const k=tag+req.socket.remoteAddress,t=Date.now();RL[k]=(RL[k]||[]).filter(x=>t-x<6e5);if(RL[k].length>=n)return true;RL[k].push(t);return false};
const emailOk=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e||'');
const sessao=(res,uid)=>{const t=crypto.randomBytes(24).toString('hex');run('INSERT INTO sessions VALUES(?,?,?)',t,uid,Date.now()+864e5);res.setHeader('Set-Cookie',`sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`)};
// Cria (ou reaproveita) a pessoa; se houver senha, cria conta com perfil FIXO "aluno" (nunca vem do cliente)
function criarAluno(b){const nome=String(b.nome||'').trim(),email=String(b.email||'').toLowerCase().trim(),senha=String(b.senha||'');
 if(nome.length<3)return {erro:'Informe o nome completo.',code:400};if(!emailOk(email))return {erro:'Informe um e-mail válido.',code:400};
 if(senha&&senha.length<8)return {erro:'A senha precisa ter ao menos 8 caracteres.',code:400};
 const idade=b.nasc?(Date.now()-new Date(b.nasc))/31557600000:null;if(b.nasc&&isNaN(idade))return {erro:'Data de nascimento inválida.',code:400};
 if(idade!==null&&idade<18&&!String(b.responsavel||'').trim())return {erro:'Para menores de 18 anos, informe o responsável.',code:400};
 if(senha&&one('SELECT 1 FROM users WHERE email=?',email))return {erro:'Este e-mail já possui conta. Faça login.',code:409};
 let pe=one('SELECT id FROM pessoas WHERE lower(email)=? AND lower(nome)=?',email,nome.toLowerCase());
 if(pe&&senha)return {erro:'Já existe um cadastro com esses dados. Peça à coordenação para vincular a sua conta.',code:409};
 if(!pe){const r=run("INSERT INTO pessoas(nome,nasc,tel,email,funcoes,responsavel) VALUES(?,?,?,?,'Aluno',?)",nome,b.nasc||null,b.tel||null,email,b.responsavel||null);pe={id:Number(r.lastInsertRowid)}}
 let uid=null;if(senha)uid=Number(run("INSERT INTO users(email,nome,hash,role,pessoa_id) VALUES(?,?,?,'aluno',?)",email,nome,hash(senha),pe.id).lastInsertRowid);
 return {pessoa:pe.id,uid}}
const T={unidades:['nome','uf','ativo'],modalidades:['nome','ativo'],turmas:['nome','unidade_id','modalidade_id','descricao','professor','publica','situacao'],
pessoas:['nome','cpf','nasc','tel','email','endereco','funcoes','unidade_id','ativo','responsavel'],matriculas:['pessoa_id','turma_id','data','status'],atividades:['nome','tipo','data','hora','turma_id','professor']};
const send=(r,c,o)=>{r.writeHead(c,{'Content-Type':'application/json'});r.end(JSON.stringify(o))};
const body=(r,max=1e6)=>new Promise(ok=>{let b='';r.on('data',d=>{b+=d;if(b.length>max)r.destroy()});r.on('end',()=>{try{ok(JSON.parse(b||'{}'))}catch{ok({})}})});
const audit=(u,a)=>run('INSERT INTO audit(usuario,acao) VALUES(?,?)',u.email,a);
const user=req=>{const t=(req.headers.cookie||'').match(/sid=(\w+)/);if(!t)return null;return one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE token=? AND exp>?',t[1],Date.now())};
const W=['admin','colaborador'];
http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://x'),p=u.pathname,m=req.method;
 let x0;if(m==='GET'&&(x0=p.match(/^\/media\/(\d+)$/))){const r=one('SELECT * FROM imagens WHERE id=?',x0[1]);if(!r)return send(res,404,{erro:'Imagem não encontrada'});res.writeHead(200,{'Content-Type':r.mime,'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=300'});return res.end(fs.readFileSync(path.join(__dirname,'uploads',r.arquivo)))}
 if(!p.startsWith('/api/')){let f=path.join(__dirname,'public',p==='/'?'index.html':p);if(!f.startsWith(path.join(__dirname,'public'))||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(__dirname,'public/index.html');
  res.writeHead(200,{'Content-Type':{'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'});return res.end(fs.readFileSync(f))}
 // ---- público (somente conteúdo publicado; sem dados pessoais)
 if(m==='GET'&&p.startsWith('/api/public/site/')){const r=one('SELECT published FROM site WHERE page=?',p.split('/').pop());return r?send(res,200,JSON.parse(r.published)):send(res,404,{erro:'Página não encontrada'})}
 if(m==='GET'&&p==='/api/public/turmas')return send(res,200,q(`SELECT t.id,t.nome,t.descricao,t.professor,t.situacao,un.nome unidade,mo.nome modalidade FROM turmas t LEFT JOIN unidades un ON un.id=t.unidade_id LEFT JOIN modalidades mo ON mo.id=t.modalidade_id WHERE t.publica=1`));
 if(m==='GET'&&p==='/api/public/indicadores')return send(res,200,{turmas:one('SELECT COUNT(*) n FROM turmas WHERE publica=1').n,unidades:one('SELECT COUNT(*) n FROM unidades WHERE ativo=1').n,modalidades:one('SELECT COUNT(*) n FROM modalidades WHERE ativo=1').n});
 if(m==='POST'&&p==='/api/login'){const b=await body(req),us=one('SELECT * FROM users WHERE email=?',String(b.email||'').toLowerCase().trim());
  if(!us||!check(String(b.senha||''),us.hash))return send(res,401,{erro:'E-mail ou senha inválidos.'});
  const t=crypto.randomBytes(24).toString('hex');run('INSERT INTO sessions VALUES(?,?,?)',t,us.id,Date.now()+864e5);
  res.setHeader('Set-Cookie',`sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`);return send(res,200,{email:us.email,role:us.role})}
if(m==='POST'&&p==='/api/cadastro'){if(limited(req,5,'c'))return send(res,429,{erro:'Muitas tentativas. Tente novamente em alguns minutos.'});const b=await body(req);
  if(!b.senha)return send(res,400,{erro:'Informe uma senha.'});const r=criarAluno(b);if(r.erro)return send(res,r.code,{erro:r.erro});sessao(res,r.uid);audit({email:String(b.email).toLowerCase()},'Cadastro de aluno');return send(res,200,{role:'aluno'})}
 if(m==='POST'&&p==='/api/public/matricula'){if(limited(req,5,'m'))return send(res,429,{erro:'Muitas tentativas. Tente novamente em alguns minutos.'});const b=await body(req),tn=one('SELECT id FROM turmas WHERE id=? AND publica=1',b.turma_id);
  if(!tn)return send(res,400,{erro:'Escolha uma turma disponível.'});const r=criarAluno(b);if(r.erro)return send(res,r.code,{erro:r.erro});
  if(one("SELECT 1 FROM matriculas WHERE pessoa_id=? AND turma_id=? AND status IN ('Ativa','Pendente')",r.pessoa,tn.id))return send(res,409,{erro:'Já existe uma matrícula para esta turma.'});
  run("INSERT INTO matriculas(pessoa_id,turma_id,data,status) VALUES(?,?,?,'Pendente')",r.pessoa,tn.id,new Date().toISOString().slice(0,10));if(r.uid)sessao(res,r.uid);audit({email:String(b.email).toLowerCase()},'Pedido de matrícula (turma #'+tn.id+')');return send(res,200,{conta:!!r.uid})}
 // ---- autenticado
 const me=user(req);if(!me)return send(res,401,{erro:'Não autenticado.'});
 if(me.role==='aluno'&&!['/api/aluno/minha','/api/me','/api/logout'].includes(p))return send(res,403,{erro:'Acesso restrito.'});
 if(p==='/api/aluno/minha'){const sq=`(SELECT COUNT(*) FROM frequencia f JOIN atividades a ON a.id=f.atividade_id WHERE f.pessoa_id=m.pessoa_id AND a.turma_id=m.turma_id`;
  return send(res,200,{pessoa:one('SELECT nome,email,tel,nasc FROM pessoas WHERE id=?',me.pessoa_id),matriculas:q(`SELECT m.id,m.status,m.data,t.nome turma,${sq}) total,${sq} AND f.status='Presente') presencas FROM matriculas m JOIN turmas t ON t.id=m.turma_id WHERE m.pessoa_id=?`,me.pessoa_id)})}
 if(p==='/api/me')return send(res,200,{email:me.email,nome:me.nome,role:me.role});
 if(m==='POST'&&p==='/api/logout'){run('DELETE FROM sessions WHERE user_id=?',me.id);return send(res,200,{})}
 const isAdmin=me.role==='admin',canW=W.includes(me.role);
 let x;
 if(p==='/api/dashboard')return send(res,200,{membros:one('SELECT COUNT(*) n FROM pessoas').n,alunos:one("SELECT COUNT(*) n FROM pessoas WHERE funcoes LIKE '%Aluno%' AND ativo=1").n,professores:one("SELECT COUNT(*) n FROM pessoas WHERE funcoes LIKE '%Professor%'").n,voluntarios:one("SELECT COUNT(*) n FROM pessoas WHERE funcoes LIKE '%Volunt%'").n,estagiarios:one("SELECT COUNT(*) n FROM pessoas WHERE funcoes LIKE '%Est%'").n,turmas:one('SELECT COUNT(*) n FROM turmas').n,matriculas:one('SELECT COUNT(*) n FROM matriculas').n,atividades:one('SELECT COUNT(*) n FROM atividades').n,frequencia:(r=>r.t?Math.round(100*r.p/r.t):0)(one("SELECT COUNT(*) t,SUM(status='Presente') p FROM frequencia")),recentes:q('SELECT usuario,acao,criado FROM audit ORDER BY id DESC LIMIT 8')});
 if((x=p.match(/^\/api\/matriculas\/(\d+)\/(encerrar|transferir|aprovar|recusar)$/))&&m==='POST'){if(!canW)return send(res,403,{erro:'Sem permissão.'});
  const mt=one('SELECT * FROM matriculas WHERE id=?',x[1]),pend=['aprovar','recusar'].includes(x[2]);if(!mt||mt.status!==(pend?'Pendente':'Ativa'))return send(res,409,{erro:pend?'Somente matrículas pendentes podem ser aprovadas ou recusadas.':'Somente matrículas ativas podem ser alteradas.'});
  if(pend){run('UPDATE matriculas SET status=? WHERE id=?',x[2]==='aprovar'?'Ativa':'Recusada',mt.id);audit(me,`${x[2]==='aprovar'?'Aprovou':'Recusou'} matrícula #${mt.id}`);return send(res,200,{})}const hoje=new Date().toISOString().slice(0,10);
  if(x[2]==='encerrar'){run("UPDATE matriculas SET status='Encerrada',data_fim=? WHERE id=?",hoje,mt.id);audit(me,'Encerrou matrícula #'+mt.id);return send(res,200,{})}
  const b=await body(req),tn=one('SELECT id FROM turmas WHERE id=?',b.turma_id);if(!tn||tn.id===mt.turma_id)return send(res,400,{erro:'Escolha uma turma de destino diferente.'});
  if(one("SELECT 1 FROM matriculas WHERE pessoa_id=? AND turma_id=? AND status='Ativa'",mt.pessoa_id,tn.id))return send(res,409,{erro:'O aluno já está matriculado nessa turma.'});
  db.exec('BEGIN');try{run("UPDATE matriculas SET status='Transferida',data_fim=? WHERE id=?",hoje,mt.id);const r=run("INSERT INTO matriculas(pessoa_id,turma_id,data,status) VALUES(?,?,?,'Ativa')",mt.pessoa_id,tn.id,hoje);db.exec('COMMIT');audit(me,`Transferiu matrícula #${mt.id} para turma #${tn.id}`);return send(res,200,{id:Number(r.lastInsertRowid)})}catch(e){db.exec('ROLLBACK');throw e}}
 if((x=p.match(/^\/api\/t\/(\w+)(?:\/(\d+))?$/))&&T[x[1]]){const [,t,id]=x,cols=T[t];
  if(m==='GET')return send(res,200,q(`SELECT * FROM ${t} ORDER BY id DESC`));
  if(!canW)return send(res,403,{erro:'Sem permissão.'});
  const b=await body(req);for(const c of cols)if(b[c]==='')b[c]=null;
  if(cols.includes('nome')&&!String(b.nome||'').trim())return send(res,400,{erro:'O nome é obrigatório.'});
  const DF={status:'Ativa',situacao:'Ativa',ativo:1,publica:0};const v=cols.map(c=>b[c]??(m==='POST'?DF[c]:undefined)??null);
  if(t==='matriculas'&&m==='POST'&&one("SELECT 1 FROM matriculas WHERE pessoa_id=? AND turma_id=? AND status='Ativa'",b.pessoa_id,b.turma_id))return send(res,409,{erro:'O aluno já possui matrícula ativa nesta turma.'});
  try{if(m==='POST'){const r=run(`INSERT INTO ${t}(${cols})VALUES(${cols.map(()=>'?')})`,...v);audit(me,`Criou ${t} #${r.lastInsertRowid}`);return send(res,200,{id:Number(r.lastInsertRowid)})}
   if(m==='PUT'&&id){run(`UPDATE ${t} SET ${cols.map(c=>c+'=?')} WHERE id=?`,...v,id);audit(me,`Editou ${t} #${id}`);return send(res,200,{})}}
  catch(e){return send(res,409,{erro:/UNIQUE/.test(e.message)?'Registro duplicado (CPF ou nome já cadastrado).':'Dados inválidos.'})}}
 if(p==='/api/freq'&&m==='GET'){const a=u.searchParams.get('atividade');return send(res,200,q(`SELECT p.id,p.nome,(SELECT status FROM frequencia f WHERE f.atividade_id=? AND f.pessoa_id=p.id) status FROM matriculas m JOIN pessoas p ON p.id=m.pessoa_id WHERE m.status='Ativa' AND m.turma_id=(SELECT turma_id FROM atividades WHERE id=?)`,a,a))}
 if(p==='/api/freq'&&m==='POST'){if(!['admin','professor','colaborador'].includes(me.role))return send(res,403,{erro:'Sem permissão.'});const b=await body(req);
  for(const r of b.registros||[]){if(!['Presente','Ausente','Falta justificada'].includes(r.status))continue;run('INSERT OR REPLACE INTO frequencia VALUES(?,?,?)',b.atividade_id,r.pessoa_id,r.status)}
  audit(me,`Chamada atividade #${b.atividade_id}`);return send(res,200,{})}
 if(p==='/api/relatorio'){const rows=q(`SELECT p.nome aluno,t.nome turma,COUNT(f.status) total,SUM(f.status='Presente') presencas,SUM(f.status='Ausente') ausencias,SUM(f.status='Falta justificada') justificadas FROM frequencia f JOIN pessoas p ON p.id=f.pessoa_id JOIN atividades a ON a.id=f.atividade_id JOIN turmas t ON t.id=a.turma_id WHERE (?1 IS NULL OR t.id=?1) AND (?2 IS NULL OR a.data>=?2) AND (?3 IS NULL OR a.data<=?3) AND (?4 IS NULL OR t.unidade_id=?4) AND (?5 IS NULL OR t.modalidade_id=?5) AND (?6 IS NULL OR a.professor LIKE '%'||?6||'%') AND (?7 IS NULL OR p.id=?7) GROUP BY p.id,t.id`,u.searchParams.get('turma')||null,u.searchParams.get('de')||null,u.searchParams.get('ate')||null,u.searchParams.get('unidade')||null,u.searchParams.get('modalidade')||null,u.searchParams.get('professor')||null,u.searchParams.get('aluno')||null);if(u.searchParams.get('formato')==='csv'){res.writeHead(200,{'Content-Type':'text/csv;charset=utf-8','Content-Disposition':'attachment; filename=relatorio.csv'});return res.end('\ufeffAluno;Turma;Total;Presenças;Ausências;Justificadas\n'+rows.map(r=>[r.aluno,r.turma,r.total,r.presencas,r.ausencias,r.justificadas].join(';')).join('\n'))}return send(res,200,rows)}
 // ---- site: somente administrador (validado no servidor)
 if(p==='/api/imagens'){if(!isAdmin)return send(res,403,{erro:'Somente administradores.'});
  if(m==='GET')return send(res,200,q('SELECT id,nome,mime,criado FROM imagens ORDER BY id DESC'));
  if(m==='POST'){const b=await body(req,8e6),ok=['image/png','image/jpeg','image/webp','image/gif'];if(!ok.includes(b.mime)||!b.conteudo)return send(res,400,{erro:'Envie uma imagem PNG, JPG, WebP ou GIF.'});
   const buf=Buffer.from(b.conteudo,'base64');if(buf.length>5e6||buf.length<10)return send(res,400,{erro:'Imagem inválida ou maior que 5 MB.'});
   const f=crypto.randomBytes(12).toString('hex');fs.mkdirSync(path.join(__dirname,'uploads'),{recursive:true});fs.writeFileSync(path.join(__dirname,'uploads',f),buf);
   const r=run('INSERT INTO imagens(nome,mime,arquivo) VALUES(?,?,?)',String(b.nome||'imagem').slice(0,100),b.mime,f);audit(me,'Upload imagem #'+r.lastInsertRowid);return send(res,200,{id:Number(r.lastInsertRowid),url:'/media/'+r.lastInsertRowid})}}
 if(p.startsWith('/api/downloads')){if(!isAdmin)return send(res,403,{erro:'Somente administradores.'});
  if(m==='GET'&&p==='/api/downloads')return send(res,200,q('SELECT id,nome,versao,descricao,criado FROM arquivos ORDER BY id DESC'));
  if(m==='POST'){const b=await body(req,3e7);if(!b.nome||!b.versao||!b.conteudo)return send(res,400,{erro:'Informe nome, versão e arquivo.'});
   const f=crypto.randomBytes(12).toString('hex');fs.mkdirSync(path.join(__dirname,'uploads'),{recursive:true});fs.writeFileSync(path.join(__dirname,'uploads',f),Buffer.from(b.conteudo,'base64'));
   run('INSERT INTO arquivos(nome,versao,descricao,arquivo) VALUES(?,?,?,?)',b.nome,b.versao,b.descricao??null,f);audit(me,'Upload '+b.nome+' v'+b.versao);return send(res,200,{})}
  if((x=p.match(/^\/api\/downloads\/(\d+)\/file$/))&&m==='GET'){const r=one('SELECT * FROM arquivos WHERE id=?',x[1]);if(!r)return send(res,404,{erro:'Não encontrado'});
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+encodeURIComponent(r.nome)+'"'});return res.end(fs.readFileSync(path.join(__dirname,'uploads',r.arquivo)))}}
 if(p.startsWith('/api/site')){if(!isAdmin)return send(res,403,{erro:'Somente administradores podem editar o site.'});
  if(p==='/api/site'&&m==='GET')return send(res,200,q('SELECT * FROM site'));
  if((x=p.match(/^\/api\/site\/(\w+)\/(draft|publish|versions|restore)$/))){const pg=x[1];
   if(x[2]==='versions')return send(res,200,q('SELECT id,criado FROM site_versions WHERE page=? ORDER BY id DESC',pg));
   if(x[2]==='draft'){run('UPDATE site SET draft=? WHERE page=?',JSON.stringify(await body(req)),pg);audit(me,`Rascunho ${pg}`);return send(res,200,{})}
   if(x[2]==='publish'){const r=one('SELECT draft FROM site WHERE page=?',pg);run('UPDATE site SET published=draft WHERE page=?',pg);run('INSERT INTO site_versions(page,content) VALUES(?,?)',pg,r.draft);audit(me,`Publicou ${pg}`);return send(res,200,{})}
   if(x[2]==='restore'){const b=await body(req),v=one('SELECT content FROM site_versions WHERE id=? AND page=?',b.id,pg);if(!v)return send(res,404,{erro:'Versão não encontrada'});run('UPDATE site SET draft=?,published=? WHERE page=?',v.content,v.content,pg);audit(me,`Restaurou ${pg} v${b.id}`);return send(res,200,{})}}}
 if(p==='/api/users'&&isAdmin){if(m==='GET')return send(res,200,q('SELECT id,email,nome,role FROM users'));
  if(m==='POST'){const b=await body(req);if(!['admin','professor','colaborador','consulta'].includes(b.role)||!b.email||String(b.senha||'').length<8)return send(res,400,{erro:'Dados inválidos (senha mínima de 8 caracteres).'});
   try{run('INSERT INTO users(email,nome,hash,role) VALUES(?,?,?,?)',b.email.toLowerCase(),b.nome??null,hash(b.senha),b.role);audit(me,'Criou usuário '+b.email);return send(res,200,{})}catch{return send(res,409,{erro:'E-mail já cadastrado.'})}}}
 send(res,403,{erro:'Acesso negado.'})
}catch(e){console.error(e);send(res,500,{erro:'Erro interno.'})}}).listen(process.env.PORT||3000,()=>console.log('SIS FREQUÊNCIA em http://localhost:'+(process.env.PORT||3000)));
