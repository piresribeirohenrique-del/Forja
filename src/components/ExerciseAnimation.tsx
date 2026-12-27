import { useState } from 'react';
import { Pause, Play, Gauge } from 'lucide-react';
import { AnimationType } from '../types';

interface Props {
  type: AnimationType;
  compact?: boolean;
  showControls?: boolean;
  className?: string;
}

const ANIMATION_LABELS: Record<AnimationType, string> = {
  'press-horizontal': 'Empurrada horizontal',
  'press-vertical': 'Empurrada vertical',
  fly: 'Adução em arco',
  'pull-vertical': 'Puxada vertical',
  row: 'Remada horizontal',
  'lateral-raise': 'Abdução lateral',
  curl: 'Flexão de cotovelo',
  'tricep-ext': 'Extensão de cotovelo',
  squat: 'Flexão de joelho e quadril',
  hinge: 'Dobradiça de quadril',
  'leg-curl': 'Flexão de joelho (posterior)',
  'leg-ext': 'Extensão de joelho (quadríceps)',
  'hip-thrust': 'Extensão de quadril',
  plank: 'Isometria do core',
  crunch: 'Flexão de tronco / pelve',
};

export function ExerciseAnimation({
  type,
  compact = false,
  showControls = false,
  className = '',
}: Props) {
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);

  const svgClass = `w-full h-full ${paused ? 'svg-paused' : ''} ${slow ? 'svg-slow' : ''}`;

  const renderGraphic = () => {
    const accent = '#A3E635';
    const body = '#CBD5E1';
    const joint = '#F8FAFC';
    const gear = '#475569';
    const floor = '#262A31';

    switch (type) {
      case 'press-horizontal':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de supino / empurrada horizontal">
            {/* Bench */}
            <rect x="42" y="76" width="96" height="8" rx="3" fill={gear} />
            <rect x="54" y="84" width="6" height="24" rx="2" fill={gear} />
            <rect x="120" y="84" width="6" height="24" rx="2" fill={gear} />
            <line x1="16" y1="108" x2="164" y2="108" stroke={floor} strokeWidth="2" />
            {/* Athlete torso & head */}
            <circle cx="54" cy="64" r="8" fill={body} />
            <rect x="64" y="64" width="52" height="11" rx="5" fill={body} />
            <path d="M114 70 L138 78 L142 104" stroke={body} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {/* Guide path */}
            <line x1="86" y1="26" x2="86" y2="62" stroke={accent} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.45" />
            {/* Animated barbell + hands */}
            <g className="animate-press-bar">
              <line x1="86" y1="62" x2="86" y2="52" stroke={joint} strokeWidth="6" strokeLinecap="round" opacity="0.25" />
              <line x1="56" y1="54" x2="116" y2="54" stroke={accent} strokeWidth="4" strokeLinecap="round" />
              <rect x="50" y="42" width="10" height="24" rx="3" fill={accent} />
              <rect x="112" y="42" width="10" height="24" rx="3" fill={accent} />
              <circle cx="86" cy="54" r="4" fill={joint} />
            </g>
            <path d="M150 62 L150 32 M146 37 L150 32 L154 37" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
          </svg>
        );

      case 'press-vertical':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de desenvolvimento vertical">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Bench back */}
            <rect x="85" y="54" width="8" height="44" rx="3" fill={gear} />
            <rect x="76" y="96" width="26" height="6" rx="2" fill={gear} />
            {/* Body */}
            <circle cx="90" cy="48" r="9" fill={body} />
            <rect x="76" y="59" width="28" height="32" rx="8" fill={body} />
            {/* Animated dumbbells */}
            <g className="animate-press-bar">
              <line x1="68" y1="58" x2="76" y2="66" stroke={joint} strokeWidth="5" strokeLinecap="round" />
              <line x1="112" y1="58" x2="104" y2="66" stroke={joint} strokeWidth="5" strokeLinecap="round" />
              <rect x="56" y="49" width="18" height="8" rx="3" fill={accent} />
              <rect x="106" y="49" width="18" height="8" rx="3" fill={accent} />
              <circle cx="65" cy="53" r="3" fill="#0C0D0F" />
              <circle cx="115" cy="53" r="3" fill="#0C0D0F" />
            </g>
            <path d="M144 68 L144 26 M140 32 L144 26 L148 32" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
          </svg>
        );

      case 'fly':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de crucifixo / adução em arco">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Arc guide */}
            <path d="M40 58 A 50 42 0 0 1 140 58" fill="none" stroke={accent} strokeWidth="1.5" strokeDasharray="3 4" opacity="0.45" />
            {/* Torso */}
            <circle cx="90" cy="40" r="8" fill={body} />
            <rect x="74" y="52" width="32" height="38" rx="9" fill={body} />
            {/* Left arm */}
            <g className="animate-arm-left-fly" style={{ transformOrigin: '74px 60px' }}>
              <line x1="74" y1="60" x2="40" y2="54" stroke={joint} strokeWidth="6" strokeLinecap="round" />
              <circle cx="38" cy="54" r="6" fill={accent} />
            </g>
            {/* Right arm */}
            <g className="animate-arm-right-fly" style={{ transformOrigin: '106px 60px' }}>
              <line x1="106" y1="60" x2="140" y2="54" stroke={joint} strokeWidth="6" strokeLinecap="round" />
              <circle cx="142" cy="54" r="6" fill={accent} />
            </g>
          </svg>
        );

      case 'pull-vertical':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de puxada frontal vertical">
            {/* Pulley frame */}
            <line x1="90" y1="10" x2="90" y2="54" stroke={gear} strokeWidth="2" />
            <rect x="72" y="8" width="36" height="6" rx="2" fill={gear} />
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Seat */}
            <rect x="68" y="96" width="44" height="6" rx="2" fill={gear} />
            {/* Athlete */}
            <circle cx="90" cy="60" r="8" fill={body} />
            <rect x="76" y="70" width="28" height="26" rx="8" fill={body} />
            {/* Animated bar */}
            <g className="animate-press-down">
              <line x1="48" y1="44" x2="132" y2="44" stroke={accent} strokeWidth="4" strokeLinecap="round" />
              <circle cx="58" cy="44" r="4.5" fill={joint} />
              <circle cx="122" cy="44" r="4.5" fill={joint} />
              <line x1="58" y1="46" x2="76" y2="74" stroke={body} strokeWidth="4" strokeLinecap="round" opacity="0.6" />
              <line x1="122" y1="46" x2="104" y2="74" stroke={body} strokeWidth="4" strokeLinecap="round" opacity="0.6" />
            </g>
            <path d="M148 28 L148 64 M144 58 L148 64 L152 58" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
          </svg>
        );

      case 'row':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de remada horizontal">
            <line x1="18" y1="108" x2="162" y2="108" stroke={floor} strokeWidth="2" />
            {/* Cable anchor */}
            <rect x="148" y="42" width="10" height="66" rx="3" fill={gear} />
            {/* Athlete seated facing right */}
            <circle cx="62" cy="42" r="8" fill={body} />
            <rect x="52" y="52" width="20" height="34" rx="7" fill={body} />
            <line x1="64" y1="84" x2="112" y2="96" stroke={body} strokeWidth="7" strokeLinecap="round" />
            {/* Cable guide */}
            <line x1="76" y1="68" x2="148" y2="68" stroke={accent} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.45" />
            {/* Moving handle */}
            <g className="animate-row-pull">
              <line x1="102" y1="68" x2="148" y2="68" stroke={gear} strokeWidth="2" />
              <line x1="66" y1="60" x2="102" y2="68" stroke={joint} strokeWidth="6" strokeLinecap="round" />
              <rect x="97" y="58" width="9" height="20" rx="3" fill={accent} />
            </g>
            <path d="M130 34 L94 34 M100 30 L94 34 L100 38" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
          </svg>
        );

      case 'lateral-raise':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de elevação lateral">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Torso */}
            <circle cx="90" cy="30" r="8" fill={body} />
            <rect x="76" y="40" width="28" height="36" rx="8" fill={body} />
            <line x1="82" y1="76" x2="80" y2="106" stroke={body} strokeWidth="6" strokeLinecap="round" />
            <line x1="98" y1="76" x2="100" y2="106" stroke={body} strokeWidth="6" strokeLinecap="round" />
            {/* Left arm raising */}
            <g className="animate-lateral-left" style={{ transformOrigin: '76px 46px' }}>
              <line x1="76" y1="46" x2="68" y2="76" stroke={joint} strokeWidth="5.5" strokeLinecap="round" />
              <circle cx="67" cy="79" r="5.5" fill={accent} />
            </g>
            {/* Right arm raising */}
            <g className="animate-lateral-right" style={{ transformOrigin: '104px 46px' }}>
              <line x1="104" y1="46" x2="112" y2="76" stroke={joint} strokeWidth="5.5" strokeLinecap="round" />
              <circle cx="113" cy="79" r="5.5" fill={accent} />
            </g>
          </svg>
        );

      case 'curl':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de rosca de bíceps">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Torso side view */}
            <circle cx="82" cy="28" r="8" fill={body} />
            <rect x="72" y="38" width="20" height="38" rx="7" fill={body} />
            <line x1="82" y1="76" x2="82" y2="106" stroke={body} strokeWidth="6.5" strokeLinecap="round" />
            {/* Upper arm fixed */}
            <line x1="82" y1="45" x2="86" y2="68" stroke={joint} strokeWidth="6" strokeLinecap="round" />
            {/* Forearm pivoting at elbow */}
            <g className="animate-curl-left" style={{ transformOrigin: '86px 68px' }}>
              <line x1="86" y1="68" x2="86" y2="94" stroke={joint} strokeWidth="5.5" strokeLinecap="round" />
              <rect x="78" y="90" width="16" height="8" rx="3" fill={accent} />
            </g>
            <circle cx="86" cy="68" r="3" fill="#0C0D0F" />
            <path d="M114 82 A 28 28 0 0 0 108 42" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="3 3" opacity="0.65" />
          </svg>
        );

      case 'tricep-ext':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de extensão de tríceps">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Cable */}
            <line x1="116" y1="12" x2="116" y2="48" stroke={gear} strokeWidth="2" />
            {/* Athlete */}
            <circle cx="72" cy="30" r="8" fill={body} />
            <rect x="64" y="40" width="18" height="36" rx="7" fill={body} />
            <line x1="72" y1="76" x2="72" y2="106" stroke={body} strokeWidth="6.5" strokeLinecap="round" />
            {/* Upper arm fixed */}
            <line x1="74" y1="46" x2="86" y2="62" stroke={joint} strokeWidth="6" strokeLinecap="round" />
            {/* Forearm extending downward */}
            <g className="animate-curl-right" style={{ transformOrigin: '86px 62px' }}>
              <line x1="86" y1="62" x2="110" y2="54" stroke={joint} strokeWidth="5.5" strokeLinecap="round" />
              <circle cx="114" cy="52" r="6" fill={accent} />
            </g>
            <path d="M126 52 L126 88 M122 82 L126 88 L130 82" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.65" />
          </svg>
        );

      case 'squat':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de agachamento">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Fixed feet */}
            <rect x="78" y="102" width="22" height="6" rx="3" fill={body} />
            {/* Animated hip/torso/bar */}
            <g className="animate-squat-hip">
              <line x1="86" y1="68" x2="102" y2="86" stroke={body} strokeWidth="7" strokeLinecap="round" />
              <line x1="102" y1="86" x2="88" y2="102" stroke={body} strokeWidth="6.5" strokeLinecap="round" opacity="0.85" />
              <rect x="74" y="36" width="22" height="34" rx="7" fill={body} />
              <circle cx="88" cy="24" r="8" fill={body} />
              {/* Barbell */}
              <circle cx="76" cy="36" r="10" fill={accent} opacity="0.9" />
              <circle cx="76" cy="36" r="3" fill="#0C0D0F" />
            </g>
            <path d="M140 34 L140 72 M136 66 L140 72 L144 66" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
          </svg>
        );

      case 'hinge':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de stiff / dobradiça de quadril">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Legs nearly straight */}
            <line x1="78" y1="62" x2="82" y2="104" stroke={body} strokeWidth="7.5" strokeLinecap="round" />
            <rect x="78" y="102" width="18" height="6" rx="3" fill={body} />
            {/* Torso hinging forward at hip */}
            <g className="animate-hinge-torso" style={{ transformOrigin: '78px 62px' }}>
              <rect x="68" y="28" width="20" height="36" rx="7" fill={body} />
              <circle cx="78" cy="18" r="8" fill={body} />
              <line x1="80" y1="36" x2="100" y2="66" stroke={joint} strokeWidth="5" strokeLinecap="round" />
              <circle cx="102" cy="68" r="7" fill={accent} />
            </g>
            <circle cx="78" cy="62" r="3.5" fill={accent} />
          </svg>
        );

      case 'leg-ext':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de cadeira extensora">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Seat */}
            <rect x="46" y="42" width="8" height="38" rx="3" fill={gear} />
            <rect x="46" y="76" width="44" height="8" rx="3" fill={gear} />
            {/* Body */}
            <circle cx="62" cy="34" r="8" fill={body} />
            <rect x="54" y="44" width="18" height="30" rx="6" fill={body} />
            <line x1="66" y1="72" x2="96" y2="72" stroke={body} strokeWidth="8" strokeLinecap="round" />
            {/* Pivoting shin */}
            <g className="animate-leg-ext" style={{ transformOrigin: '96px 72px' }}>
              <line x1="96" y1="72" x2="96" y2="102" stroke={joint} strokeWidth="7" strokeLinecap="round" />
              <circle cx="100" cy="96" r="6" fill={accent} />
            </g>
            <circle cx="96" cy="72" r="3.5" fill="#0C0D0F" />
          </svg>
        );

      case 'leg-curl':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de mesa/cadeira flexora">
            <line x1="20" y1="108" x2="160" y2="108" stroke={floor} strokeWidth="2" />
            {/* Bench */}
            <rect x="38" y="72" width="76" height="8" rx="3" fill={gear} />
            {/* Body lying prone */}
            <circle cx="52" cy="60" r="8" fill={body} />
            <rect x="60" y="60" width="44" height="11" rx="5" fill={body} />
            {/* Pivoting lower leg */}
            <g className="animate-leg-curl" style={{ transformOrigin: '104px 66px' }}>
              <line x1="104" y1="66" x2="140" y2="66" stroke={joint} strokeWidth="7" strokeLinecap="round" />
              <circle cx="136" cy="66" r="6" fill={accent} />
            </g>
            <path d="M138 52 A 28 28 0 0 0 112 28" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="3 3" opacity="0.65" />
          </svg>
        );

      case 'hip-thrust':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de elevação pélvica">
            <line x1="18" y1="108" x2="162" y2="108" stroke={floor} strokeWidth="2" />
            {/* Bench */}
            <rect x="26" y="66" width="28" height="42" rx="4" fill={gear} />
            {/* Foot anchored */}
            <rect x="122" y="102" width="20" height="6" rx="3" fill={body} />
            {/* Animated pelvis/bar */}
            <g className="animate-hip-thrust">
              <circle cx="48" cy="54" r="7" fill={body} />
              <line x1="56" y1="64" x2="96" y2="74" stroke={body} strokeWidth="9" strokeLinecap="round" />
              <line x1="96" y1="74" x2="130" y2="74" stroke={body} strokeWidth="7" strokeLinecap="round" />
              <line x1="130" y1="74" x2="130" y2="102" stroke={body} strokeWidth="6.5" strokeLinecap="round" opacity="0.8" />
              <circle cx="96" cy="68" r="9" fill={accent} />
              <circle cx="96" cy="68" r="3" fill="#0C0D0F" />
            </g>
          </svg>
        );

      case 'plank':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de prancha isométrica">
            <line x1="18" y1="98" x2="162" y2="98" stroke={floor} strokeWidth="2.5" />
            <g className="animate-plank-breath">
              {/* Forearms */}
              <line x1="48" y1="94" x2="62" y2="94" stroke={joint} strokeWidth="5.5" strokeLinecap="round" />
              <line x1="60" y1="94" x2="60" y2="72" stroke={joint} strokeWidth="5.5" strokeLinecap="round" />
              {/* Straight plank body */}
              <circle cx="48" cy="64" r="8" fill={body} />
              <line x1="60" y1="68" x2="142" y2="88" stroke={body} strokeWidth="10" strokeLinecap="round" />
              {/* Core highlight */}
              <line x1="82" y1="73" x2="108" y2="79" stroke={accent} strokeWidth="5" strokeLinecap="round" />
              {/* Feet */}
              <line x1="142" y1="88" x2="142" y2="96" stroke={body} strokeWidth="5" strokeLinecap="round" />
            </g>
            {/* Alignment guideline */}
            <line x1="56" y1="56" x2="148" y2="78" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          </svg>
        );

      case 'crunch':
        return (
          <svg viewBox="0 0 180 120" className={svgClass} aria-label="Animação de abdominal crunch">
            <line x1="18" y1="98" x2="162" y2="98" stroke={floor} strokeWidth="2.5" />
            {/* Bent legs */}
            <line x1="94" y1="88" x2="118" y2="68" stroke={body} strokeWidth="7.5" strokeLinecap="round" />
            <line x1="118" y1="68" x2="138" y2="94" stroke={body} strokeWidth="7" strokeLinecap="round" />
            {/* Animated upper torso curling */}
            <g className="animate-crunch-torso" style={{ transformOrigin: '94px 88px' }}>
              <line x1="94" y1="88" x2="54" y2="86" stroke={body} strokeWidth="10" strokeLinecap="round" />
              <circle cx="44" cy="82" r="8" fill={body} />
              <line x1="72" y1="87" x2="88" y2="88" stroke={accent} strokeWidth="5" strokeLinecap="round" />
            </g>
            <path d="M44 68 A 40 40 0 0 1 68 44" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="3 3" opacity="0.65" />
          </svg>
        );
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-[#0F1114] border border-[#262A31] ${
        compact ? 'w-20 h-16 shrink-0' : 'w-full aspect-[16/10]'
      } ${className}`}
    >
      {renderGraphic()}
      {!compact && showControls && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#A1A9B8] bg-[#0C0D0F]/85 backdrop-blur-sm px-2.5 py-1 rounded-md border border-[#262A31]">
            {ANIMATION_LABELS[type]}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSlow((s) => !s)}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                slow
                  ? 'bg-[#A3E635] text-[#0C0D0F] border-[#A3E635]'
                  : 'bg-[#0C0D0F]/85 text-[#D1D5DB] border-[#262A31] hover:border-[#3E4552]'
              }`}
              title="Alternar câmera lenta"
            >
              <Gauge className="w-3.5 h-3.5" />
              {slow ? '0.5×' : '1×'}
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center bg-[#0C0D0F]/85 text-[#F1F3F5] border border-[#262A31] hover:border-[#3E4552] transition-colors"
              aria-label={paused ? 'Reproduzir animação' : 'Pausar animação'}
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
