export type CategoriaProfissional =
  | 'manicure'
  | 'cabelo'
  | 'trancista'
  | 'estetica'
  | 'massoterapia'
  | 'sobrancelha_cilios'
  | 'maquiagem'
  | 'depilacao'
  | 'outros';

export interface CategoriaPreset {
  id: CategoriaProfissional;
  label: string;
  nomeExemplo: string;
  categoriasServicos: string[];
  servicosRapidos: {
    nome: string;
    categoria: string;
    duracaoMin: number;
    preco: number;
    sinalPixValor?: number;
  }[];
  especialidades: string[];
  perguntaSugerida: string;
}

export const CATEGORIAS_CATALOGO: Record<CategoriaProfissional, CategoriaPreset> = {
  manicure: {
    id: 'manicure',
    label: 'Manicure & Nail Design',
    nomeExemplo: 'Ana Unhas',
    categoriasServicos: ['Alongamento', 'Postiça', 'Manutenção', 'Outros'],
    servicosRapidos: [
      { nome: 'Alongamento em Gel', categoria: 'Alongamento', duracaoMin: 120, preco: 120, sinalPixValor: 30 },
      { nome: 'Fibra de Vidro', categoria: 'Alongamento', duracaoMin: 150, preco: 140, sinalPixValor: 30 },
      { nome: 'Soft Gel', categoria: 'Alongamento', duracaoMin: 90, preco: 90, sinalPixValor: 20 },
      { nome: 'Postiça Realista', categoria: 'Postiça', duracaoMin: 60, preco: 65 },
      { nome: 'Manutenção em Gel', categoria: 'Manutenção', duracaoMin: 90, preco: 80, sinalPixValor: 20 },
      { nome: 'Pé e Mão', categoria: 'Outros', duracaoMin: 60, preco: 45 },
      { nome: 'Esmaltação em Gel', categoria: 'Outros', duracaoMin: 60, preco: 60 },
      { nome: 'Blindagem', categoria: 'Outros', duracaoMin: 60, preco: 70 },
      { nome: 'Spa dos Pés', categoria: 'Outros', duracaoMin: 60, preco: 55 }
    ],
    especialidades: [
      'Pé e Mão',
      'Unha em Gel',
      'Fibra de Vidro',
      'Alongamento',
      'Blindagem',
      'Nail Art',
      'Spa dos Pés'
    ],
    perguntaSugerida: 'Possui alguma alergia a esmalte, acetona ou gel?'
  },
  trancista: {
    id: 'trancista',
    label: 'Trancista',
    nomeExemplo: 'Carla Tranças',
    categoriasServicos: ['Box Braids', 'Nagô', 'Manutenção', 'Outros'],
    servicosRapidos: [
      { nome: 'Box Braids Média', categoria: 'Box Braids', duracaoMin: 300, preco: 260, sinalPixValor: 50 },
      { nome: 'Box Braids Longa', categoria: 'Box Braids', duracaoMin: 420, preco: 320, sinalPixValor: 60 },
      { nome: 'Trança Nagô Topo', categoria: 'Nagô', duracaoMin: 90, preco: 80, sinalPixValor: 20 },
      { nome: 'Goddess Braids', categoria: 'Outros', duracaoMin: 360, preco: 290, sinalPixValor: 50 },
      { nome: 'Manutenção de Tranças', categoria: 'Manutenção', duracaoMin: 120, preco: 110 }
    ],
    especialidades: ['Box Braids', 'Trança Nagô', 'Knotless', 'Goddess Braids', 'Gypsy Braids', 'Entrelace'],
    perguntaSugerida: 'Você já tem o jumbo/fibra ou prefere que eu forneça?'
  },
  cabelo: {
    id: 'cabelo',
    label: 'Cabeleireira',
    nomeExemplo: 'Studio Bella Hair',
    categoriasServicos: ['Corte & Escova', 'Química', 'Coloração', 'Tratamentos', 'Outros'],
    servicosRapidos: [
      { nome: 'Escova + Hidratação', categoria: 'Corte & Escova', duracaoMin: 90, preco: 85 },
      { nome: 'Corte Feminino', categoria: 'Corte & Escova', duracaoMin: 60, preco: 70 },
      { nome: 'Progressiva', categoria: 'Química', duracaoMin: 240, preco: 220, sinalPixValor: 50 },
      { nome: 'Mechas / Iluminado', categoria: 'Coloração', duracaoMin: 300, preco: 320, sinalPixValor: 80 },
      { nome: 'Cronograma Capilar', categoria: 'Tratamentos', duracaoMin: 90, preco: 95 }
    ],
    especialidades: ['Corte', 'Escova', 'Progressiva', 'Mechas', 'Coloração', 'Cachos', 'Tratamentos'],
    perguntaSugerida: 'Qual o comprimento do seu cabelo e tem química recente?'
  },
  estetica: {
    id: 'estetica',
    label: 'Estética Facial & Corporal',
    nomeExemplo: 'Clínica Pele Viva',
    categoriasServicos: ['Facial', 'Corporal', 'Pós-Operatório', 'Outros'],
    servicosRapidos: [
      { nome: 'Limpeza de Pele Profunda', categoria: 'Facial', duracaoMin: 90, preco: 130, sinalPixValor: 30 },
      { nome: 'Drenagem Linfática', categoria: 'Corporal', duracaoMin: 60, preco: 110 },
      { nome: 'Peeling de Diamante', categoria: 'Facial', duracaoMin: 60, preco: 120 },
      { nome: 'Dermaplaning', categoria: 'Facial', duracaoMin: 60, preco: 100 },
      { nome: 'Modeladora Corporal', categoria: 'Corporal', duracaoMin: 60, preco: 110 }
    ],
    especialidades: ['Limpeza de Pele', 'Drenagem', 'Peeling', 'Microagulhamento', 'Pós-Operatório', 'Skin Care'],
    perguntaSugerida: 'Está gestante, usando ácidos ou possui alguma alergia?'
  },
  massoterapia: {
    id: 'massoterapia',
    label: 'Massoterapia',
    nomeExemplo: 'Espaço Zen Mãos',
    categoriasServicos: ['Relaxante', 'Terapêutica', 'Estética', 'Outros'],
    servicosRapidos: [
      { nome: 'Massagem Relaxante (1h)', categoria: 'Relaxante', duracaoMin: 60, preco: 110 },
      { nome: 'Liberação Miofascial', categoria: 'Terapêutica', duracaoMin: 60, preco: 120 },
      { nome: 'Ventosaterapia', categoria: 'Terapêutica', duracaoMin: 60, preco: 100 },
      { nome: 'Pedras Quentes', categoria: 'Relaxante', duracaoMin: 90, preco: 150, sinalPixValor: 30 },
      { nome: 'Reflexologia Podal', categoria: 'Outros', duracaoMin: 45, preco: 80 }
    ],
    especialidades: ['Relaxante', 'Terapêutica', 'Desportiva', 'Ventosaterapia', 'Drenagem', 'Quick Massage'],
    perguntaSugerida: 'Tem alguma dor localizada, lesão recente ou está gestante?'
  },
  sobrancelha_cilios: {
    id: 'sobrancelha_cilios',
    label: 'Sobrancelha & Cílios',
    nomeExemplo: 'Lash & Brow Studio',
    categoriasServicos: ['Sobrancelha', 'Cílios', 'Manutenção', 'Outros'],
    servicosRapidos: [
      { nome: 'Design de Sobrancelha', categoria: 'Sobrancelha', duracaoMin: 30, preco: 35 },
      { nome: 'Design com Henna', categoria: 'Sobrancelha', duracaoMin: 45, preco: 50 },
      { nome: 'Brow Lamination', categoria: 'Sobrancelha', duracaoMin: 60, preco: 95 },
      { nome: 'Extensão Volume Brasileiro', categoria: 'Cílios', duracaoMin: 120, preco: 140, sinalPixValor: 30 },
      { nome: 'Manutenção de Cílios', categoria: 'Manutenção', duracaoMin: 90, preco: 95 }
    ],
    especialidades: ['Design com Henna', 'Brow Lamination', 'Volume Brasileiro', 'Fio a Fio', 'Lash Lifting'],
    perguntaSugerida: 'Já teve alergia a cola de cílios ou henna anteriormente?'
  },
  maquiagem: {
    id: 'maquiagem',
    label: 'Maquiagem',
    nomeExemplo: 'Ju Make Up',
    categoriasServicos: ['Social', 'Noiva & Eventos', 'Penteado', 'Outros'],
    servicosRapidos: [
      { nome: 'Maquiagem Social', categoria: 'Social', duracaoMin: 75, preco: 130, sinalPixValor: 40 },
      { nome: 'Maquiagem + Penteado', categoria: 'Penteado', duracaoMin: 120, preco: 220, sinalPixValor: 60 },
      { nome: 'Maquiagem Formanda', categoria: 'Noiva & Eventos', duracaoMin: 90, preco: 170, sinalPixValor: 50 },
      { nome: 'Automaquiagem VIP', categoria: 'Outros', duracaoMin: 120, preco: 180 }
    ],
    especialidades: ['Social', 'Noivas', 'Formandas', 'Pele Madura', 'Pele Negra', 'Penteado'],
    perguntaSugerida: 'Qual o horário do seu evento e tipo de pele?'
  },
  depilacao: {
    id: 'depilacao',
    label: 'Depilação',
    nomeExemplo: 'Pele Lisa Studio',
    categoriasServicos: ['Cera', 'Facial', 'Pacotes', 'Outros'],
    servicosRapidos: [
      { nome: 'Meia Perna + Axila', categoria: 'Cera', duracaoMin: 45, preco: 55 },
      { nome: 'Virilha Completa', categoria: 'Cera', duracaoMin: 45, preco: 65 },
      { nome: 'Pacote Completo', categoria: 'Pacotes', duracaoMin: 90, preco: 130 },
      { nome: 'Buço e Rosto', categoria: 'Facial', duracaoMin: 30, preco: 30 }
    ],
    especialidades: ['Cera Quente', 'Cera Roll-on', 'Egípcia (Linha)', 'Pele Sensível'],
    perguntaSugerida: 'Está usando algum ácido ou tem pele sensível?'
  },
  outros: {
    id: 'outros',
    label: 'Outros Serviços Autônomos',
    nomeExemplo: 'Meu Espaço',
    categoriasServicos: ['Principais', 'Pacotes', 'Outros'],
    servicosRapidos: [
      { nome: 'Atendimento Padrão (1h)', categoria: 'Principais', duracaoMin: 60, preco: 80 },
      { nome: 'Sessão Completa (2h)', categoria: 'Pacotes', duracaoMin: 120, preco: 150, sinalPixValor: 30 },
      { nome: 'Avaliação / Consulta', categoria: 'Outros', duracaoMin: 30, preco: 50 }
    ],
    especialidades: ['Hora Marcada', 'Atendimento Personalizado', 'Domicílio', 'Pacotes'],
    perguntaSugerida: 'Alguma observação importante antes do atendimento?'
  }
};

export const CATEGORIAS_LISTA = Object.values(CATEGORIAS_CATALOGO);
