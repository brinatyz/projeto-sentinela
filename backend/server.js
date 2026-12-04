
const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const FRONTEND_DIR = path.resolve(__dirname, "../frontend");
const DB_FILE = path.resolve(__dirname, "db.json");

app.use(express.static(FRONTEND_DIR));

// ================================
// BANCO DE DADOS
// ================================

function bancoInicial() {
    return {
        usuarios: [],
        pacientes: [],
        triagens: [],
        consultas: [],
        chamadaAtual: null,
        historicoChamadas: [],
        estoque: []
    };
}

function readDB() {
    if (!fs.existsSync(DB_FILE)) {
        const db = bancoInicial();

        fs.writeFileSync(
            DB_FILE,
            JSON.stringify(db, null, 2),
            "utf8"
        );

        return db;
    }

    const conteudo = fs.readFileSync(DB_FILE, "utf8");
    const db = JSON.parse(conteudo);

    if (!db || typeof db !== "object" || Array.isArray(db)) {
        throw new Error("Formato do banco de dados inválido.");
    }

    db.usuarios = Array.isArray(db.usuarios) ? db.usuarios : [];
    db.pacientes = Array.isArray(db.pacientes) ? db.pacientes : [];
    db.triagens = Array.isArray(db.triagens) ? db.triagens : [];
    db.consultas = Array.isArray(db.consultas) ? db.consultas : [];
    db.historicoChamadas = Array.isArray(db.historicoChamadas)
        ? db.historicoChamadas
        : [];
    db.estoque = Array.isArray(db.estoque) ? db.estoque : [];

    if (!("chamadaAtual" in db)) {
        db.chamadaAtual = null;
    }

    return db;
}

function writeDB(db) {
    fs.writeFileSync(
        DB_FILE,
        JSON.stringify(db, null, 2),
        "utf8"
    );
}

function texto(valor) {
    return String(valor ?? "").trim();
}

function gerarId() {
    return Date.now() + Math.floor(Math.random() * 1000);
}

// ================================
// PÁGINA INICIAL
// ================================

app.get("/", (req, res) => {
    res.sendFile(
        path.join(FRONTEND_DIR, "index.html")
    );
});

// ================================
// USUÁRIOS
// ================================

app.post("/usuarios", (req, res) => {
    try {
        const db = readDB();

        const usuario = texto(req.body.usuario);
        const senha = String(req.body.senha ?? "");
        const tipo = texto(req.body.tipo);

        const setoresValidos = [
            "atendimento",
            "triagem",
            "medico"
        ];

        if (!usuario || !senha || !tipo) {
            return res.status(400).json({
                erro: "Preencha todos os campos."
            });
        }

        if (!setoresValidos.includes(tipo)) {
            return res.status(400).json({
                erro: "Selecione um setor válido."
            });
        }

        const existe = db.usuarios.some(
            u => texto(u.usuario).toLowerCase() === usuario.toLowerCase()
        );

        if (existe) {
            return res.status(409).json({
                erro: "Esse nome de usuário já está cadastrado."
            });
        }

        const novoUsuario = {
            id: gerarId(),
            usuario,
            senha,
            tipo
        };

        db.usuarios.push(novoUsuario);
        writeDB(db);

        res.status(201).json({
            mensagem: "Usuário cadastrado com sucesso!",
            usuario: {
                id: novoUsuario.id,
                usuario: novoUsuario.usuario,
                tipo: novoUsuario.tipo
            }
        });

    } catch (erro) {
        console.error("Erro ao cadastrar usuário:", erro);

        res.status(500).json({
            erro: "Erro ao cadastrar usuário."
        });
    }
});

app.get("/usuarios", (req, res) => {
    try {
        const db = readDB();

        res.json(
            db.usuarios.map(({ senha, ...usuario }) => usuario)
        );

    } catch (erro) {
        console.error("Erro ao listar usuários:", erro);

        res.status(500).json({
            erro: "Erro ao buscar usuários."
        });
    }
});

// ================================
// LOGIN
// ================================

app.post("/login", (req, res) => {
    try {
        const db = readDB();

        const usuario = texto(req.body.usuario);
        const senha = String(req.body.senha ?? "");

        const encontrado = db.usuarios.find(
            u => u.usuario === usuario && u.senha === senha
        );

        if (!encontrado) {
            return res.status(401).json({
                erro: "Usuário ou senha incorretos."
            });
        }

        res.json({
            id: encontrado.id,
            usuario: encontrado.usuario,
            tipo: encontrado.tipo
        });

    } catch (erro) {
        console.error("Erro no login:", erro);

        res.status(500).json({
            erro: "Erro interno ao realizar login."
        });
    }
});

// ================================
// ATENDIMENTO
// ================================

app.post("/atendimento", (req, res) => {
    try {
        const db = readDB();

        const nome = texto(req.body.nome);
        const cpf = texto(req.body.cpf);
        const tipo = texto(req.body.tipo);

        if (!nome || !cpf || !tipo) {
            return res.status(400).json({
                erro: "Preencha nome, CPF e tipo de atendimento."
            });
        }

        const paciente = {
            id: gerarId(),
            nome,
            cpf,
            tipo,
            status: "triagem",
            createdAt: new Date().toISOString()
        };

        db.pacientes.push(paciente);
        writeDB(db);

        res.status(201).json({
            mensagem: "Paciente enviado para triagem!",
            paciente
        });

    } catch (erro) {
        console.error("Erro no atendimento:", erro);

        res.status(500).json({
            erro: "Erro ao cadastrar paciente."
        });
    }
});

app.get("/pacientes", (req, res) => {
    try {
        const db = readDB();
        res.json(db.pacientes);

    } catch (erro) {
        console.error("Erro ao listar pacientes:", erro);

        res.status(500).json({
            erro: "Erro ao buscar pacientes."
        });
    }
});

// ================================
// TRIAGEM
// ================================

app.post("/triagem", (req, res) => {
    try {
        const db = readDB();

        const nome = texto(req.body.nome);
        const sintoma = texto(req.body.sintoma);

        const temperaturaInformada = req.body.temperatura;
        const temperatura = Number(temperaturaInformada);

        const alergia = texto(req.body.alergia) || "Nenhuma";
        const observacao = texto(req.body.observacao);

        if (
            !nome ||
            !sintoma ||
            temperaturaInformada === "" ||
            temperaturaInformada === null ||
            temperaturaInformada === undefined ||
            !Number.isFinite(temperatura)
        ) {
            return res.status(400).json({
                erro: "Preencha nome, sintoma e temperatura."
            });
        }

        // Classificação demonstrativa do projeto.
        const riscosVermelhos = [
            "infarto",
            "avc",
            "convulsao",
            "hemorragia",
            "falta_ar_grave"
        ];

        const riscosAmarelos = [
            "febre",
            "vomito",
            "diarreia",
            "falta_ar_moderada"
        ];

        let risco = "verde";

        if (
            temperatura >= 39 ||
            riscosVermelhos.includes(sintoma)
        ) {
            risco = "vermelho";

        } else if (
            temperatura >= 38 ||
            riscosAmarelos.includes(sintoma)
        ) {
            risco = "amarelo";
        }

        const triagem = {
            id: gerarId(),
            nome,
            sintoma,
            temperatura,
            alergia,
            observacao,
            risco,
            status: "aguardando_medico",
            createdAt: new Date().toISOString()
        };

        db.triagens.push(triagem);

        const paciente = db.pacientes.find(
            p =>
                texto(p.nome).toLowerCase() === nome.toLowerCase() &&
                p.status === "triagem"
        );

        if (paciente) {
            paciente.status = "aguardando_medico";
        }

        writeDB(db);

        res.status(201).json(triagem);

    } catch (erro) {
        console.error("Erro na triagem:", erro);

        res.status(500).json({
            erro: "Erro ao cadastrar triagem."
        });
    }
});

app.get("/triagens", (req, res) => {
    try {
        const db = readDB();

        res.json(
            db.triagens.filter(t => t.status !== "atendido")
        );

    } catch (erro) {
        console.error("Erro ao listar triagens:", erro);

        res.status(500).json({
            erro: "Erro ao buscar triagens."
        });
    }
});

// ================================
// LISTA DE MEDICAÇÕES
// ================================

app.get("/lista-medicacoes", (req, res) => {
    res.json([
        "Dipirona",
        "Paracetamol",
        "Ibuprofeno",
        "Amoxicilina",
        "Azitromicina",
        "Loratadina",
        "Omeprazol",
        "Buscopan",
        "Dramin",
        "Soro fisiológico"
    ]);
});

// ================================
// CONSULTA MÉDICA
// ================================

app.post("/consulta", (req, res) => {
    try {
        const db = readDB();

        const paciente = texto(req.body.paciente);
        const diagnostico = texto(req.body.diagnostico);
        const medicacao = texto(req.body.medicacao);
        const obs = texto(req.body.obs);

        if (!paciente || !diagnostico || !medicacao) {
            return res.status(400).json({
                erro: "Informe paciente, diagnóstico e medicação."
            });
        }

        const consulta = {
            id: gerarId(),
            paciente,
            diagnostico,
            medicacao,
            obs,
            createdAt: new Date().toISOString()
        };

        db.consultas.push(consulta);

        const triagem = db.triagens.find(
            t =>
                texto(t.nome).toLowerCase() === paciente.toLowerCase() &&
                t.status !== "atendido"
        );

        if (triagem) {
            triagem.status = "atendido";
        }

        const cadastro = db.pacientes.find(
            p => texto(p.nome).toLowerCase() === paciente.toLowerCase()
        );

        if (cadastro) {
            cadastro.status = "atendido";
        }

        writeDB(db);

        res.status(201).json({
            mensagem: "Consulta salva com sucesso!",
            consulta
        });

    } catch (erro) {
        console.error("Erro na consulta:", erro);

        res.status(500).json({
            erro: "Erro ao salvar consulta."
        });
    }
});

app.get("/medicacoes", (req, res) => {
    try {
        const db = readDB();
        res.json(db.consultas);

    } catch (erro) {
        console.error("Erro ao listar medicações:", erro);

        res.status(500).json({
            erro: "Erro ao buscar medicações."
        });
    }
});

// ================================
// ALMOXARIFADO - ESTOQUE
// ================================

// LISTAR MEDICAMENTOS

app.get("/estoque", (req, res) => {
    try {
        const db = readDB();
        res.json(db.estoque);

    } catch (erro) {
        console.error("Erro ao carregar estoque:", erro);

        res.status(500).json({
            erro: "Erro ao carregar estoque."
        });
    }
});

// CADASTRAR NOVO MEDICAMENTO

app.post("/estoque", (req, res) => {
    try {
        const db = readDB();

        const nome = texto(req.body.nome);
        const quantidade = Number(req.body.quantidade);
        const unidade = texto(req.body.unidade);
        const categoria = texto(req.body.categoria);
        const validade = texto(req.body.validade);

        if (!nome || !unidade || !categoria) {
            return res.status(400).json({
                erro: "Preencha nome, unidade e categoria."
            });
        }

        if (!Number.isInteger(quantidade) || quantidade <= 0) {
            return res.status(400).json({
                erro: "Informe uma quantidade inteira maior que zero."
            });
        }

        const existe = db.estoque.some(
            m => texto(m.nome).toLowerCase() === nome.toLowerCase()
        );

        if (existe) {
            return res.status(409).json({
                erro: "Esse medicamento já está cadastrado. Utilize a opção de repor existente."
            });
        }

        const medicamento = {
            id: gerarId(),
            nome,
            quantidade,
            unidade,
            categoria,
            validade,
            createdAt: new Date().toISOString()
        };

        db.estoque.push(medicamento);
        writeDB(db);

        console.log("Medicamento cadastrado:", nome);

        res.status(201).json({
            mensagem: "Medicamento cadastrado com sucesso!",
            medicamento
        });

    } catch (erro) {
        console.error("Erro ao cadastrar medicamento:", erro);

        res.status(500).json({
            erro: "Erro ao cadastrar medicamento."
        });
    }
});

// REPOR QUANTIDADE DE MEDICAMENTO EXISTENTE

app.patch("/estoque/:id", (req, res) => {
    try {
        const db = readDB();

        const id = Number(req.params.id);
        const quantidade = Number(req.body.quantidade);

        if (!Number.isSafeInteger(id)) {
            return res.status(400).json({
                erro: "Identificador inválido."
            });
        }

        if (!Number.isInteger(quantidade) || quantidade <= 0) {
            return res.status(400).json({
                erro: "Informe uma quantidade inteira maior que zero."
            });
        }

        const medicamento = db.estoque.find(
            m => Number(m.id) === id
        );

        if (!medicamento) {
            return res.status(404).json({
                erro: "Medicamento não encontrado."
            });
        }

        medicamento.quantidade =
            (Number(medicamento.quantidade) || 0) + quantidade;

        writeDB(db);

        console.log("Estoque reposto:", medicamento.nome);

        res.json({
            mensagem: "Estoque atualizado com sucesso!",
            medicamento
        });

    } catch (erro) {
        console.error("Erro ao repor estoque:", erro);

        res.status(500).json({
            erro: "Erro ao atualizar estoque."
        });
    }
});

// EXCLUIR MEDICAMENTO

app.delete("/estoque/:id", (req, res) => {
    try {
        const db = readDB();
        const id = Number(req.params.id);

        const indice = db.estoque.findIndex(
            m => Number(m.id) === id
        );

        if (indice === -1) {
            return res.status(404).json({
                erro: "Medicamento não encontrado."
            });
        }

        const removido = db.estoque.splice(indice, 1)[0];

        writeDB(db);

        res.json({
            mensagem: "Medicamento removido com sucesso!",
            medicamento: removido
        });

    } catch (erro) {
        console.error("Erro ao remover medicamento:", erro);

        res.status(500).json({
            erro: "Erro ao remover medicamento."
        });
    }
});

// ================================
// TV - CHAMAR PACIENTE
// ================================

app.post("/tv/chamar", (req, res) => {
    try {
        const db = readDB();

        const paciente = texto(req.body.paciente);
        const localTipo = texto(req.body.localTipo) || "GUICHÊ";
        const localNumero = texto(req.body.localNumero) || "01";

        if (!paciente) {
            return res.status(400).json({
                erro: "Informe o nome do paciente."
            });
        }

        const chamada = {
            id: gerarId(),
            localTipo,
            localNumero,
            paciente,
            createdAt: new Date().toISOString()
        };

        db.chamadaAtual = chamada;
        db.historicoChamadas.unshift(chamada);

        db.historicoChamadas =
            db.historicoChamadas.slice(0, 8);

        writeDB(db);

        res.status(201).json({
            mensagem: "Paciente chamado na TV!",
            chamada
        });

    } catch (erro) {
        console.error("Erro ao chamar paciente:", erro);

        res.status(500).json({
            erro: "Erro ao chamar paciente na TV."
        });
    }
});

// CONSULTAR CHAMADA DA TV

app.get("/tv/chamado", (req, res) => {
    try {
        const db = readDB();

        res.json({
            chamada: db.chamadaAtual,
            historico: db.historicoChamadas
        });

    } catch (erro) {
        console.error("Erro ao consultar TV:", erro);

        res.status(500).json({
            erro: "Erro ao buscar chamadas."
        });
    }
});

// ================================
// ROTAS NÃO ENCONTRADAS
// ================================

app.use((req, res) => {
    res.status(404).json({
        erro: "Rota não encontrada.",
        rota: req.originalUrl
    });
});

// ================================
// TRATAMENTO DE ERROS
// ================================

app.use((erro, req, res, next) => {
    console.error("Erro interno:", erro);

    if (res.headersSent) {
        return next(erro);
    }

    res.status(500).json({
        erro: "Erro interno no servidor."
    });
});

// ================================
// INICIAR SERVIDOR
// ================================

if (require.main === module) {
    app.listen(PORT, () => {
        console.log("================================");
        console.log("HOSPITAL SABRI iniciado!");
        console.log(`Servidor: http://localhost:${PORT}`);
        console.log(`Banco de dados: ${DB_FILE}`);
        console.log("================================");
    });
}

module.exports = app;
