import { ArrowLeft, Copy, Download, Printer, QrCode, Share2, Sparkles } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MelhorarPaginaNudge } from '../components/MelhorarPaginaNudge';
import { clearToken, fetchMyProfile, getToken } from '../lib/api';
import { Profissional, TemaCor } from '../types/profile';

const THEME_GRADIENT_COLORS: Record<TemaCor, [string, string]> = {
  rose: ['#db2777', '#f43f5e'],
  lavender: ['#9333ea', '#d946ef'],
  coral: ['#f97316', '#f43f5e'],
  emerald: ['#059669', '#14b8a6'],
  amber: ['#d97706', '#eab308'],
  slate: ['#1e293b', '#475569']
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ShareKitPage() {
  const navigate = useNavigate();
  const [pro, setPro] = useState<Profissional | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [cardDataUrl, setCardDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!getToken()) {
      navigate('/entrar');
      return;
    }

    fetchMyProfile()
      .then(({ profissional }) => setPro(profissional))
      .catch(() => {
        clearToken();
        navigate('/entrar');
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  useEffect(() => {
    if (!pro) return;
    const publicUrl = `${window.location.origin}/m/${pro.slug}`;

    QRCode.toDataURL(publicUrl, {
      width: 600,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' }
    })
      .then(async (qrUrl) => {
        setQrDataUrl(qrUrl);

        // Gera cartão digital 1080x1920 para Status do WhatsApp
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1920;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const [c1, c2] = THEME_GRADIENT_COLORS[pro.temaCor] || THEME_GRADIENT_COLORS.rose;
        const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
        grad.addColorStop(0, c1);
        grad.addColorStop(1, c2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 1920);

        // Card branco central
        ctx.fillStyle = '#ffffff';
        drawRoundedRect(ctx, 90, 220, 900, 1480, 56);
        ctx.fill();

        // Avatar ou iniciais
        const centerX = 540;
        const avatarY = 390;
        const avatarR = 110;
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, avatarY, avatarR, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        if (pro.fotoUrl) {
          try {
            const avatarImg = await loadImage(pro.fotoUrl);
            ctx.drawImage(avatarImg, centerX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
          } catch {
            ctx.fillStyle = c1;
            ctx.fillRect(centerX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
          }
        } else {
          ctx.fillStyle = c1;
          ctx.fillRect(centerX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
          const initials = pro.nomeFantasia
            .split(' ')
            .slice(0, 2)
            .map((p) => p[0])
            .join('')
            .toUpperCase();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 84px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(initials, centerX, avatarY + 4);
        }
        ctx.restore();

        // Nome fantasia e bairro
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 64px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pro.nomeFantasia.slice(0, 24), centerX, 580);

        ctx.fillStyle = '#64748b';
        ctx.font = '500 36px sans-serif';
        ctx.fillText(`Bairro ${pro.bairro}`, centerX, 642);

        // Especialidades (até 3)
        if (pro.especialidades.length > 0) {
          ctx.fillStyle = c1;
          ctx.font = '600 32px sans-serif';
          ctx.fillText(pro.especialidades.slice(0, 3).join('  •  '), centerX, 712);
        }

        // Chamada principal
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 44px sans-serif';
        ctx.fillText('Agende seu horário online!', centerX, 820);

        ctx.fillStyle = '#475569';
        ctx.font = '400 32px sans-serif';
        ctx.fillText('Sem precisar baixar app e com lembrete no WhatsApp', centerX, 876);

        // QR Code central
        const qrImg = await loadImage(qrUrl);
        ctx.fillStyle = '#f8fafc';
        drawRoundedRect(ctx, 290, 940, 500, 500, 36);
        ctx.fill();
        ctx.drawImage(qrImg, 320, 970, 440, 440);

        // Link
        ctx.fillStyle = c1;
        ctx.font = 'bold 34px monospace';
        const shortUrl = publicUrl.replace(/^https?:\/\//, '');
        ctx.fillText(shortUrl.slice(0, 38), centerX, 1530);

        // Rodapé Dondoca
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 28px sans-serif';
        ctx.fillText('Aponte a câmera ou clique no link • Dondocca', centerX, 1615);

        setCardDataUrl(canvas.toDataURL('image/png'));
      })
      .catch(() => {});
  }, [pro]);

  if (loading || !pro) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-sm text-slate-500">
        Preparando seu QR Code e Cartão Digital...
      </main>
    );
  }

  const publicUrl = `${window.location.origin}/m/${pro.slug}`;
  const whatsappText = encodeURIComponent(
    `Oi! Agora você pode agendar seu horário comigo rapidinho pelo meu link (sem baixar app): ${publicUrl}`
  );

  function downloadDataUrl(dataUrl: string, filename: string) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <canvas ref={canvasRef} className="hidden" />

      {/* Topo (oculto na impressão) */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3 print:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              to="/painel"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-sm font-bold text-slate-900">QR Code & Cartão Digital</h1>
              <p className="text-[11px] text-slate-500">Pronto para imprimir e postar no Status</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-5 px-4 pt-5">
        <div className="print:hidden">
          <MelhorarPaginaNudge pro={pro} variant="strip" context="divulgar" />
        </div>

        {/* Bloco 1: Placa QR Code para espelho/balcão (otimizada para print/PDF) */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm print:border-2 print:border-slate-900 print:shadow-none">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 print:bg-transparent">
            <QrCode className="h-3.5 w-3.5" /> Placa para Espelho / Balcão
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">{pro.nomeFantasia}</h2>
            <p className="text-xs text-slate-500">Aponte a câmera do celular para agendar seu horário</p>
          </div>

          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt={`QR Code de ${pro.nomeFantasia}`}
              className="mx-auto h-52 w-52 rounded-2xl border border-slate-200 p-2"
            />
          )}

          <p className="font-mono text-xs text-slate-600 break-all">{publicUrl}</p>

          <div className="grid grid-cols-2 gap-2 pt-1 print:hidden">
            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={() => downloadDataUrl(qrDataUrl, `qrcode-${pro.slug}.png`)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" /> Baixar PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" /> Imprimir / PDF
            </button>
          </div>
        </section>

        {/* Bloco 2: Cartão Digital 1080x1920 para Status do WhatsApp */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:hidden">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Sparkles className="h-4 w-4 text-brand-600" /> Cartão para Status do WhatsApp
              </h2>
              <p className="text-xs text-slate-500">
                Imagem vertical pronta (1080×1920) com sua cor, link e QR Code.
              </p>
            </div>
          </div>

          {cardDataUrl && (
            <img
              src={cardDataUrl}
              alt="Prévia do cartão digital"
              className="mx-auto w-56 rounded-2xl border border-slate-200 shadow-md"
            />
          )}

          <div className="grid gap-2">
            <button
              type="button"
              disabled={!cardDataUrl}
              onClick={() => downloadDataUrl(cardDataUrl, `cartao-status-${pro.slug}.png`)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <Download className="h-4 w-4" /> Baixar Cartão para Status (PNG)
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(publicUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-2.5 text-xs font-semibold text-slate-700"
              >
                <Copy className="h-3.5 w-3.5" /> {copied ? 'Copiado!' : 'Copiar link'}
              </button>

              <a
                href={`https://wa.me/?text=${whatsappText}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Share2 className="h-3.5 w-3.5" /> Enviar no WhatsApp
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
