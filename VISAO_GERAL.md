# MentorIA — Arquitetura de Microlearning Adaptativo Baseada em Inteligência Aumentada

## 1. Visão Geral

MentorIA é uma **arquitetura educacional inovadora** que integra **Inteligência Aumentada (AuI)**, **microlearning adaptativo** e **monitoramento em tempo real** para criar trilhas de aprendizagem personalizadas e responsivas.

A arquitetura foi projetada com foco em dois atores principais:

- **Educador 5.0**: Profissional que usa inteligência aumentada como ferramenta de curadoria, personalização e tomada de decisão pedagógica. Não é substituído, mas **ampliado** por sistemas inteligentes.
- **Learner 5.0**: Estudante protagonista de sua jornada de aprendizagem, apoiado por tecnologias adaptativas que respeitam seu ritmo, estilo e necessidades cognitivas.

**Princípios Fundamentais:**
- ✓ Centralidade do Educador: decisões pedagógicas permanecem com o educador
- ✓ Respeito à Diversidade: adaptação real para diferentes perfis de aprendizagem
- ✓ Integração Fluida: planejamento, personalização, avaliação e intervenção em um único ecossistema
- ✓ Transparência de Dados: educador sempre informado sobre padrões e dificuldades

## 2. Modelo Educacional: Educação 5.0

A Educação 5.0 representa a integração entre **tecnologia**, **humanização** e **personalização**, promovendo ambientes de aprendizagem **adaptados, centrados no estudante e mediados criticamente pelo professor**.

### 2.1 Atores do Modelo

#### Educador 5.0 — O Curador e Mediador Crítico
Profissional que atua como:
- **Curador crítico** de conteúdos gerados por IA
- **Mediador** de experiências formativas
- **Tomador de decisões** pedagógicas baseadas em dados
- **Agente ativo** de adaptação contínua

Responsabilidades principais:
1. Selecionar e preparar materiais didáticos (inputs para IA)
2. Revisar e ajustar objetivos de aprendizagem sugeridos
3. Customizar trilhas de microlearning
4. Monitorar padrões de desempenho via dashboard
5. Intervir pedagogicamente quando necessário
6. Refinar continuamente o sistema com seu feedback

#### Learner 5.0 — O Protagonista Apoiado
Estudante que:
- Lidera sua própria jornada de aprendizagem
- Avança em ritmo personalizado
- Recebe conteúdo adaptado a seu perfil
- Pratica autossupervisão e autoavaliação
- Beneficia-se de representações variadas de conceitos

## 3. Inteligência Aumentada (AuI) — O Pilar Técnico

A AuI (Augmented Intelligence) é o conceito que diferencia MentorIA: **a IA não substitui o educador, expande sua capacidade**.

### 3.1 Funções da IA na Arquitetura

| Processo | Entrada | Processamento IA | Saída | Mediação Educador |
|----------|---------|-----------------|-------|------------------|
| **Análise de Materiais** | PDFs, slides, materiais didáticos | NLP + LLM (Llama-3.3-70B) | Conceitos-chave, competências, estrutura implícita | Revisão e validação |
| **Geração de Objetivos** | Análise de materiais | LLM + taxonomia educacional | Objetivos de aprendizagem propostos | Ajuste fino e contextualização |
| **Criação de Ementa** | Objetivos validados | LLM + ordenação lógica | Sequência de tópicos | Reorganização manual |
| **Geração de Blocos** | Ementa + objetivos | Generative AI | Blocos de microlearning estruturados | Revisão e customização visual |
| **Adaptação de Conteúdo** | Desempenho do aluno + histórico | Sistema adaptativo + LLM | Reconfigurações de blocos | Insights para intervenção |
| **Análise de Padrões** | Desempenho de todos os alunos | Analytics + estatística | Dashboard com heatmaps e alertas | Decisão sobre ações |

**Tecnologia Base:** Llama-3.3-70B-Versatile (LLM open-source de alta qualidade)

## 4. Microlearning Adaptativo — A Estrutura Pedagógica

Microlearning é a organização do conteúdo em **blocos curtos, independentes, contextualizados e progressivos**, cada um representando uma unidade de aprendizagem completa.

### 4.1 Estrutura de um Bloco de Microlearning

Cada bloco é um **módulo autocontido** que segue a seguinte sequência:

```
┌─────────────────────────────────────────────────────┐
│ 1. SITUAÇÃO-PROBLEMA CONTEXTUALIZADA                │
│    • Caso real ou aplicação prática                  │
│    • Desperta curiosidade e motivação                │
│    • Conecta conhecimento a contexto do aluno        │
└─────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────┐
│ 2. OBJETIVOS DE APRENDIZAGEM EXPLÍCITOS             │
│    • O que o aluno deve dominar neste bloco         │
│    • Competências relacionadas                       │
│    • Guia para construção do percurso                │
└─────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────┐
│ 3. QUIZ DIAGNÓSTICO (Categorização Inicial)         │
│    • Mede conhecimento prévio                        │
│    • Identifica lacunas específicas                  │
│    • Dispara adaptação do percurso                   │
└─────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────┐
│ 4. CONTEÚDO ADAPTADO (Paginado e Interativo)       │
│    • Quantidade de páginas: varia por perfil        │
│    • Exemplos contextualizados                       │
│    • Interatividade: vídeos, simulações, textos     │
│    • Ajustado a partir do diagnóstico               │
└─────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────┐
│ 5. QUIZ AVALIATIVO (Medida de Domínio)             │
│    • Verifica se objetivos foram atingidos          │
│    • Fornece feedback imediato                       │
│    • Define próximo passo (sucesso ou regeneração)  │
└─────────────────────────────────────────────────────┘
                         ↓
            [Sucesso? → Próximo bloco]
            [Insucesso? → Regeneração]
```

### 4.2 Propriedades do Design de Blocos

- **Independência**: Cada bloco pode ser realizado de forma autossuficiente
- **Progressividade**: Blocos conectam-se em sequência lógica (ementa)
- **Reusabilidade**: Um mesmo bloco pode ser oferecido a múltiplos alunos/turmas
- **Regenerabilidade**: Blocos falhos são regenerados com novas representações
- **Rastreabilidade**: Cada interação é registrada para análise pedagógica

## Fluxo da arquitetura

o documento arquitetura.pdf representa o fluxo central da arquitetura.

## Categorização dos Estudantes

A arquitetura proposta categoriza os estudantes em três perfis principais, identificados dinamicamente através do **quiz diagnóstico** ao início de cada bloco de microlearning. Essa categorização não é estática — um aluno pode ser reclassificado em cada novo bloco conforme seu desempenho.

### Perfis de Alunos

#### 1. **Learner 5.0 com Altas Habilidades**
- **Característica**: Demonstra conhecimento prévio e domínio dos conceitos
- **Identificação**: Obtém pontuação alta no quiz diagnóstico
- **Trajetória no Bloco**:
  - Avança **diretamente para conteúdo mais avançado** sem passar pelos materiais introdutórios
  - Pula a sequência paginada de conteúdo curto
  - Pode acessar desafios ou extensões do tema
  - Realiza o quiz avaliativo do bloco
- **Benefício**: Não desperdiça tempo com conteúdo já dominado; mantém engajamento através de desafios progressivos
- **Adaptação do Sistema**: Oferece percursos alternativos, problemas contextualizados mais complexos

#### 2. **Learner 5.0 com Dificuldades de Aprendizagem**
- **Característica**: Possui dificuldades conceituais ou lacunas de conhecimento
- **Identificação**: Obtém pontuação baixa no quiz diagnóstico
- **Trajetória no Bloco**:
  - Percorre a **sequência completa e paginada** de conteúdo interativo
  - Se não atingir a pontuação mínima no quiz avaliativo, o bloco é **automaticamente regenerado**
  - O bloco regenerado apresenta **novas representações do mesmo objetivo de aprendizagem** (exemplos diferentes, abordagens alternativas, visualizações distintas)
  - Pode passar por **múltiplas iterações** até atingir domínio conceitual
  - Recebe feedback mais detalhado e direcionado
- **Benefício**: Respeita ritmo de aprendizagem individual; reduz frustração através de representações diversificadas
- **Adaptação do Sistema**: Varia estratégias pedagógicas a cada tentativa (mudança de contexto, exemplos diferentes, mais ou menos paginação)

#### 3. **Learner 5.0 com Comportamento Regular/Progressivo**
- **Característica**: Desempenho intermediário; progride normalmente com conteúdo estruturado
- **Identificação**: Obtém pontuação média-alta no quiz diagnóstico; consistência no quiz avaliativo
- **Trajetória no Bloco**:
  - Percorre a **sequência paginada padrão** de conteúdo interativo
  - Progride linearmente através dos tópicos do bloco
  - Realiza quiz avaliativo uma única vez ou poucas repetições
  - Não revisita conteúdo já dominado; não avança prematuramente para blocos complexos
- **Benefício**: Mantém fluxo de aprendizagem contínuo e previsível
- **Adaptação do Sistema**: Fornece suporte pedagógico padrão com conteúdo bem estruturado

### Representação Dinâmica da Categorização

```
Quiz Diagnóstico
        ↓
    Análise de Desempenho
        ↓
   ┌────────────────────────────────────────┐
   ↓                ↓                        ↓
[Alta]         [Média]                  [Baixa]
Habilidade     Progressiva               Dificuldade
   ↓                ↓                        ↓
Avança         Conteúdo                 Conteúdo
Direto         Paginado                 Paginado
   ↓           Sequencial               + Iterativo
Quiz                ↓                        ↓
Avaliativo    Quiz Avaliativo          Quiz Avaliativo
   ↓                ↓                        ↓
Próximo        Próximo Bloco            [Sucesso?]
Bloco          OU Reforço               ├─→ Sim: Próximo
               (em caso de erro)        └─→ Não: Bloco
                                        Regenerado
```

### Fluxo geral

```text
Material didático do professor
        ↓
IA analisa o conteúdo
        ↓
IA sugere objetivos de aprendizagem
        ↓
Educador revisa e ajusta os objetivos
        ↓
IA gera ementa / sequência de conteúdos
        ↓
Educador realiza ajustes finos -> podendo fazer alterações manuais nos conteúdos, objetivos e sequência
        ↓
Sistema gera menu/trilha de microlearning
        ↓
Educador revisa a trilha gerada -> podendo fazer ajustes manuais nos conteúdos dos slides, (mais ou menos como um canva, gama.ai, etc)
        ↓
Learner 5.0 acessa a trilha de microlearning
        ↓
Learner 5.0 realiza bloco diagnóstico (com quiz diagnóstico ao final)
        ↓
Desempenho do estudante é coletado -> conforme o desempenho, o sistema pode adaptar o percurso do estudante, sugerindo blocos diferentes para cada perfil de estudante
        ↓
Dashboard exibe dados ao Educador
        ↓
Educador realiza intervenções pedagógicas
        ↓
Dados retroalimentam o processo adaptativo
```

#### Fluxos Específicos por Perfil de Learner:

**Learner 5.0 com Altas Habilidades:**
```
Quiz Diagnóstico [Alta] 
        ↓
Pula introdução/conteúdo básico
        ↓
Quiz Avaliativo com desafios avançados
        ↓
Sucesso → Próximo bloco
        ↓
Dados registram: "Aceleração de conteúdo"
```

**Learner 5.0 Regular/Progressivo:**
```
Quiz Diagnóstico [Média]
        ↓
Conteúdo Paginado Padrão (sequência completa)
        ↓
Exemplos contextualizados do nível intermediário
        ↓
Quiz Avaliativo padrão
        ↓
Sucesso → Próximo bloco
        ↓
Dados registram: "Progresso linear"
```

**Learner 5.0 com Dificuldades:**
```
Quiz Diagnóstico [Baixa]
        ↓
Conteúdo Paginado Estruturado (mais passos, mais consolidação)
        ↓
Exemplos variados e contextos múltiplos
        ↓
Feedback detalhado e orientado
        ↓
Quiz Avaliativo com suporte
        ↓
    [Insucesso?]
        ├─→ SIM: Bloco Regenerado
        │   (nova abordagem, exemplos diferentes)
        │       ↓
        │   Quiz Avaliativo (tentativa 2)
        │       ↓
        │   [Iteração até sucesso]
        │
        └─→ NÃO: Próximo bloco
              ↓
Dados registram: "Múltiplas tentativas", "Reconfigurações aplicadas"
```

### Impacto da Categorização na Experiência do Learner

| Aspecto | Altas Habilidades | Regular/Progressivo | Com Dificuldades |
|---------|-------------------|-------------------|------------------|
| **Tempo em bloco** | Reduzido | Normal | Aumentado (múltiplas tentativas) |
| **Volume de conteúdo** | Reduzido (avança direto) | Completo | Completo + regenerações |
| **Tipo de conteúdo** | Avançado/Desafiador | Intermediário | Introdutório + reforço |
| **Exemplos** | Poucos, complexos | Variados | Muitos, contextos diversos |
| **Feedback** | Mínimo | Padrão | Detalhado e orientado |
| **Caminhos possíveis** | 1 (direto) | 1 (linear) | Múltiplos (iterativos) |
| **Regeneração do bloco** | Não | Raramente | Sim, iterativamente |

Esta categorização dinâmica garante que **cada Learner 5.0 receba exatamente o nível de desafio e suporte necessário**, respeitando a neurodiversidade e os diferentes ritmos de aprendizagem, enquanto mantém o **Educador 5.0 informado** sobre os padrões e podendo intervir pedagogicamente de forma precisa e personalizada.