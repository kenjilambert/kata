-- Banco "kata-contas". Criar as tabelas com:
--   npx wrangler d1 execute kata-contas --remote --file servidor/contas.sql
-- Guarda só o nome que a pessoa escolheu e um número por forma de entrar.
-- Não guarda email, foto de perfil, senha nem endereço de IP (só números feitos deles, na tabela carta).
CREATE TABLE IF NOT EXISTS conta (id TEXT PRIMARY KEY, nome TEXT NOT NULL, criada INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS acesso (via TEXT NOT NULL, sub TEXT NOT NULL, conta TEXT NOT NULL, chave TEXT, alg INTEGER, contador INTEGER NOT NULL DEFAULT 0, criado INTEGER NOT NULL, PRIMARY KEY (via, sub));
CREATE INDEX IF NOT EXISTS acesso_conta ON acesso (conta);
CREATE TABLE IF NOT EXISTS sessao (id TEXT PRIMARY KEY, conta TEXT NOT NULL, ate INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessao_conta ON sessao (conta);
CREATE INDEX IF NOT EXISTS sessao_ate ON sessao (ate);
CREATE TABLE IF NOT EXISTS desafio (id TEXT PRIMARY KEY, dados TEXT NOT NULL, ate INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS desafio_ate ON desafio (ate);
-- fotos: os números das fotos que a peça usa. O pesado vem por último na
-- linha, pra contar e procurar sem ler as imagens.
-- apagada = 1 fica como aviso pros outros aparelhos; o conteúdo sai na hora
CREATE TABLE IF NOT EXISTS peca (conta TEXT NOT NULL, uid TEXT NOT NULL, tamanho INTEGER NOT NULL, apagada INTEGER NOT NULL DEFAULT 0, mudou INTEGER NOT NULL, fotos TEXT NOT NULL DEFAULT '', dados TEXT NOT NULL, PRIMARY KEY (conta, uid));
CREATE TABLE IF NOT EXISTS foto (conta TEXT NOT NULL, id TEXT NOT NULL, tamanho INTEGER NOT NULL, tipo TEXT NOT NULL, dados BLOB NOT NULL, PRIMARY KEY (conta, id));
-- códigos mandados por email: servem pra conferir e pra limitar robô. Tudo aqui
-- é número embaralhado (nem o email nem o endereço de IP) e sai depois de um dia
CREATE TABLE IF NOT EXISTS carta (id TEXT PRIMARY KEY, sub TEXT NOT NULL, ip TEXT NOT NULL, codigo TEXT NOT NULL, conta TEXT NOT NULL, tentativas INTEGER NOT NULL, usada INTEGER NOT NULL, quando INTEGER NOT NULL);
