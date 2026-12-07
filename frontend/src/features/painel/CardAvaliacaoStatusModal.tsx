import { Download, Star, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ProReviewItem } from '../../lib/api';

interface CardAvaliacaoStatusModalProps {
  review: ProReviewItem;
  nomeFantasia: string;
  slug: string;
  onClose: () => void;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function CardAvaliacaoStatusModal({
  review,
  nomeFantasia,
  slug,
  onClose
}: CardAvaliacaoStatusModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    // Fundo editorial degradê Framboesa -> Café Expresso
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#B81D4E');
    grad.addColorStop(0.55, '#6B1330');
    grad.addColorStop(1, '#1F1918');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Moldura sutil Ouro Rosé
    ctx.strokeStyle = 'rgba(201, 138, 91, 0.45)';
    ctx.lineWidth = 6;
    ctx.strokeRect(64, 64, W - 128, H - 128);

    // Topo: selo
    ctx.fillStyle = '#FAF7F4';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AVALIAÇÃO REAL DE CLIENTE', W / 2, 230);

    // Nome do espaço
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(nomeFantasia.slice(0, 28), W / 2, 330);

    // Cartão central Creme Porcelana
    ctx.fillStyle = '#FAF7F4';
    ctx.beginPath();
    ctx.roundRect(110, 470, W - 220, 920, 48);
    ctx.fill();

    // Estrelas
    const stars = '★'.repeat(review.nota) + '☆'.repeat(Math.max(0, 5 - review.nota));
    ctx.fillStyle = '#F59E0B';
    ctx.font = 'bold 92px sans-serif';
    ctx.fillText(stars, W / 2, 620);

    // Comentário
    const texto = review.comentario?.trim()
      ? `“${review.comentario.trim()}”`
      : `“Atendimento impecável de ${review.servicoNome}! Recomendo muito!”`;
    ctx.fillStyle = '#1F1918';
    ctx.font = '600 48px Georgia, serif';
    const lines = wrapText(ctx, texto, W - 340).slice(0, 6);
    let y = 760;
    for (const line of lines) {
      ctx.fillText(line, W / 2, y);
      y += 72;
    }

    // Assinatura da cliente
    ctx.fillStyle = '#B81D4E';
    ctx.font = 'bold 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`— ${review.clienteNome}`, W / 2, 1240);
    ctx.fillStyle = '#635652';
    ctx.font = '500 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(review.servicoNome, W / 2, 1300);

    // Rodapé CTA com link da profissional
    ctx.fillStyle = '#F9A8C3';
    ctx.font = '600 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Agende seu horário online em 1 toque:', W / 2, 1580);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 44px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`dondocca.vercel.app/m/${slug}`, W / 2, 1655);

    ctx.fillStyle = 'rgba(250, 247, 244, 0.7)';
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Agenda inteligente por Dondocca', W / 2, 1785);

    setDataUrl(canvas.toDataURL('image/png'));
  }, [review, nomeFantasia, slug]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1918]/75 p-4"
    >
      <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F1918]">
            <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" /> Card pronto pro Status
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1 text-[#635652] hover:bg-[#FAF7F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        {dataUrl && (
          <img
            src={dataUrl}
            alt="Prévia do card de avaliação para Status"
            className="mx-auto max-h-[58vh] rounded-xl border border-[#EAE2DA] object-contain shadow"
          />
        )}

        <a
          href={dataUrl}
          download={`avaliacao-${slug}.png`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#B81D4E] py-3 text-xs font-bold text-white hover:bg-[#99173F]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Baixar imagem para Status / Stories
        </a>
      </div>
    </div>
  );
}
