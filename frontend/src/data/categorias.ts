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
  servicosRapidos: { nome: string; duracaoMin: number; preco: number; sinalPixValor?: number }[];
  especialidades: string[];
  perguntaSugerida: string;
}

export const CATEGORIAS_CATALOGO: Record<CategoriaProfissional, CategoriaPreset> = {
  manicure: {
    id: 'manicure',
    label: 'Manicure & Nail Design',
    nomeExemplo: 'Ana Unhas',
    servicosRapidos: [
      { nome: 'Pé e Mão', duracaoMin: 60, preco: 45 },
      { nome: 'Alongamento em Gel', duracaoMin: 120, preco: 120, sinalPixValor: 30 },
      { nome: 'Fibra de Vidro', duracaoMin: 150, preco: 140, sinalPixValor: 30 },
      { nome: 'Esmaltação em Gel', duracaoMin: 60, preco: 60 },
      { nome: 'Blindagem', duracaoMin: 60, preco: 70 },
      { nome: 'Spa dos Pés', duracaoMin: 60, preco: 55 }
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
    servicosRapidos: [
      { nome: 'Box Braids Média', duracaoMin: 300, preco: 260, sinalPixValor: 50 },
      { nome: 'Box Braids Longa', duracaoMin: 420, preco: 320, sinalPixValor: 60 },
      { nome: 'Trança Nagô Topo', duracaoMin: 90, preco: 80, sinalPixValor: 20 },
      { nome: 'Goddess Braids', duracaoMin: 360, preco: 290, sinalPixValor: 50 },
      { nome: 'Manutenção de Tranças', duracaoMin: 120, preco: 110 }
    ],
    especialidades: ['Box Braids', 'Trança Nagô', 'Knotless', 'Goddess Braids', 'Gypsy Braids', 'Entrelace'],
    perguntaSugerida: 'Você já tem o jumbo/fibra ou prefere que eu forneça?'
  },
  cabelo: {
    id: 'cabelo',
    label: 'Cabeleireira',
    nomeExemplo: 'Studio Bella Hair',
    servicosRapidos: [
      { nome: 'Escova + Hidratação', duracaoMin: 90, preco: 85 },
      { nome: 'Corte Feminino', duracaoMin: 60, preco: 70 },
      { nome: 'Progressiva', duracaoMin: 240, preco: 220, sinalPixValor: 50 },
      { nome: 'Mechas / Iluminado', duracaoMin: 300, preco: 320, sinalPixValor: 80 },
      { nome: 'Cronograma Capilar', duracaoMin: 90, preco: 95 }
    ],
    especialidades: ['Corte', 'Escova', 'Progressiva', 'Mechas', 'Coloração', 'Cachos', 'Tratamentos'],
    perguntaSugerida: 'Qual o comprimento do seu cabelo e tem química recente?'
  },
  estetica: {
    id: 'estetica',
    label: 'Estética Facial & Corporal',
    nomeExemplo: 'Clínica Pele Viva',
    servicosRapidos: [
      { nome: 'Limpeza de Pele Profunda', duracaoMin: 90, preco: 130, sinalPixValor: 30 },
      { nome: 'Drenagem Linfática', duracaoMin: 60, preco: 110 },
      { nome: 'Peeling de Diamante', duracaoMin: 60, preco: 120 },
      { nome: 'Dermaplaning', duracaoMin: 60, preco: 100 },
      { nome: 'Modeladora Corporal', duracaoMin: 60, preco: 110 }
    ],
    especialidades: ['Limpeza de Pele', 'Drenagem', 'Peeling', 'Microagulhamento', 'Pós-Operatório', 'Skin Care'],
    perguntaSugerida: 'Está gestante, usando ácidos ou possui alguma alergia?'
  },
  massoterapia: {
    id: 'massoterapia',
    label: 'Massoterapia',
    nomeExemplo: 'Espaço Zen Mãos',
    servicosRapidos: [
      { nome: 'Massagem Relaxante (1h)', duracaoMin: 60, preco: 110 },
      { nome: 'Liberação Miofascial', duracaoMin: 60, preco: 120 },
      { nome: 'Ventosaterapia', duracaoMin: 60, preco: 100 },
      { nome: 'Pedras Quentes', duracaoMin: 90, preco: 150, sinalPixValor: 30 },
      { nome: 'Reflexologia Podal', duracaoMin: 45, preco: 80 }
    ],
    especialidades: ['Relaxante', 'Terapêutica', 'Desportiva', 'Ventosaterapia', 'Drenagem', 'Quick Massage'],
    perguntaSugerida: 'Tem alguma dor localizada, lesão recente ou está gestante?'
  },
  sobrancelha_cilios: {
    id: 'sobrancelha_cilios',
    label: 'Sobrancelha & Cílios',
    nomeExemplo: 'Lash & Brow Studio',
    servicosRapidos: [
      { nome: 'Design de Sobrancelha', duracaoMin: 30, preco: 35 },
      { nome: 'Design com Henna', duracaoMin: 45, preco: 50 },
      { nome: 'Brow Lamination', duracaoMin: 60, preco: 95 },
      { nome: 'Extensão Volume Brasileiro', duracaoMin: 120, preco: 140, sinalPixValor: 30 },
      { nome: 'Manutenção de Cílios', duracaoMin: 90, preco: 95 }
    ],
    especialidades: ['Design com Henna', 'Brow Lamination', 'Volume Brasileiro', 'Fio a Fio', 'Lash Lifting'],
    perguntaSugerida: 'Já teve alergia a cola de cílios ou henna anteriormente?'
  },
  maquiagem: {
    id: 'maquiagem',
    label: 'Maquiagem',
    nomeExemplo: 'Ju Make Up',
    servicosRapidos: [
      { nome: 'Maquiagem Social', duracaoMin: 75, preco: 130, sinalPixValor: 40 },
      { nome: 'Maquiagem + Penteado', duracaoMin: 120, preco: 220, sinalPixValor: 60 },
      { nome: 'Maquiagem Formanda', duracaoMin: 90, preco: 170, sinalPixValor: 50 },
      { nome: 'Automaquiagem VIP', duracaoMin: 120, preco: 180 }
    ],
    especialidades: ['Social', 'Noivas', 'Formandas', 'Pele Madura', 'Pele Negra', 'Penteado'],
    perguntaSugerida: 'Qual o horário do seu evento e tipo de pele?'
  },
  depilacao: {
    id: 'depilacao',
    label: 'Depilação',
    nomeExemplo: 'Pele Lisa Studio',
    servicosRapidos: [
      { nome: 'Meia Perna + Axila', duracaoMin: 45, preco: 55 },
      { nome: 'Virilha Completa', duracaoMin: 45, preco: 65 },
      { nome: 'Pacote Completo', duracaoMin: 90, preco: 130 },
      { nome: 'Buço e Rosto', duracaoMin: 30, preco: 30 }
    ],
    especialidades: ['Cera Quente', 'Cera Roll-on', 'Egípcia (Linha)', 'Pele Sensível'],
    perguntaSugerida: 'Está usando algum ácido ou tem pele sensível?'
  },
  outros: {
    id: 'outros',
    label: 'Outros Serviços Autônomos',
    nomeExemplo: 'Meu Espaço',
    servicosRapidos: [
      { nome: 'Atendimento Padrão (1h)', duracaoMin: 60, preco: 80 },
      { nome: 'Sessão Completa (2h)', duracaoMin: 120, preco: 150, sinalPixValor: 30 },
      { nome: 'Avaliação / Consulta', duracaoMin: 30, preco: 50 }
    ],
    especialidades: ['Hora Marcada', 'Atendimento Personalizado', 'Domicílio', 'Pacotes'],
    perguntaSugerida: 'Alguma observação importante antes do atendimento?'
  }
};

export const CATEGORIAS_LISTA = Object.values(CATEGORIAS_CATALOGO);
