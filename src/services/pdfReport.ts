import { jsPDF } from 'jspdf';
import {
  BodyMeasurement,
  CardioSession,
  CardioType,
  DayOfWeek,
  Exercise,
  ExerciseHistoryEntry,
  Goal,
  UserProfile,
  WeeklyDayState,
  WorkoutRoutine,
} from '../types';
import { DAYS_INFO } from '../data/exercises';
import { formatFullDate, formatShortDate, getTodayDateStr } from './storage';

export interface ProgressPdfReportInput {
  profile: UserProfile;
  measurements: BodyMeasurement[];
  exercises: Exercise[];
  routines: WorkoutRoutine[];
  weekSchedule: Record<DayOfWeek, WeeklyDayState>;
  exerciseHistory: Record<string, ExerciseHistoryEntry>;
  cardioLogs: CardioSession[];
  goals: Goal[];
  workoutHistoryCount: number;
}

const CARDIO_LABEL_MAP: Record<CardioType, string> = {
  'esteira-caminhada': 'Caminhada (Esteira)',
  'esteira-corrida': 'Corrida (Esteira)',
  bicicleta: 'Bicicleta',
  eliptico: 'Elíptico',
  escada: 'Escada',
  hiit: 'HIIT',
  corda: 'Pular Corda',
};

const OBJECTIVE_LABEL_MAP: Record<string, string> = {
  hipertrofia: 'Hipertrofia',
  definicao: 'Definição',
  forca: 'Força',
  cutting: 'Cutting / Definição',
  recomposicao: 'Recomposição',
  bulking: 'Bulking',
  manutencao: 'Manutenção',
};

const LEVEL_LABEL_MAP: Record<string, string> = {
  iniciante: 'Iniciante',
  intermediario: 'Intermediário',
  avancado: 'Avançado',
};

function drawVectorChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  unit: string,
  points: { date: string; value: number }[],
  accentRgb: [number, number, number]
): void {
  // Subtle framed chart area
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title, x + 4, y + 6.5);

  if (points.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Sem registros suficientes.', x + w / 2, y + h / 2 + 2, { align: 'center' });
    return;
  }

  const first = points[0].value;
  const last = points[points.length - 1].value;
  const delta = last - first;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  const summaryStr =
    points.length > 1
      ? `${last.toFixed(1)} ${unit} (${delta > 0 ? '+' : ''}${delta.toFixed(1)})`
      : `${last.toFixed(1)} ${unit}`;
  doc.text(summaryStr, x + w - 4, y + 6.5, { align: 'right' });

  const padL = 12;
  const padR = 6;
  const padT = 12;
  const padB = 9;
  const px = x + padL;
  const py = y + padT;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const vals = points.map((p) => p.value);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const range = Math.max(1, rawMax - rawMin);
  const yMin = rawMin - range * 0.2;
  const yMax = rawMax + range * 0.2;

  // Gridlines & Y labels
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  for (const t of [0, 0.5, 1]) {
    const gy = py + ph * t;
    const gv = yMax - (yMax - yMin) * t;
    doc.setDrawColor(219, 226, 235);
    doc.setLineWidth(0.2);
    doc.line(px, gy, px + pw, gy);
    doc.setTextColor(100, 116, 139);
    doc.text(gv.toFixed(1), px - 1.5, gy + 1.5, { align: 'right' });
  }

  const coords = points.map((p, i) => ({
    cx: points.length === 1 ? px + pw / 2 : px + (i / (points.length - 1)) * pw,
    cy: py + ph - ((p.value - yMin) / (yMax - yMin)) * ph,
    date: p.date,
  }));

  // Line segments
  doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setLineWidth(0.75);
  for (let i = 1; i < coords.length; i++) {
    doc.line(coords[i - 1].cx, coords[i - 1].cy, coords[i].cx, coords[i].cy);
  }

  // Points & sparse X labels
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  coords.forEach((c, idx) => {
    doc.circle(c.cx, c.cy, 1.1, 'F');
    const showLabel =
      coords.length <= 5 || idx === 0 || idx === coords.length - 1;
    if (showLabel) {
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(6.3);
      doc.text(formatShortDate(c.date), c.cx, py + ph + 5.5, { align: 'center' });
    }
  });
}

function getBmiClassification(bmi: number): string {
  if (bmi < 18.5) return 'Abaixo do peso';
  if (bmi < 25) return 'Faixa saudável';
  if (bmi < 30) return 'Sobrepeso';
  return 'Obesidade';
}

export function generateProgressPdfReport(input: ProgressPdfReportInput): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const margin = 14;
  const contentW = pageW - margin * 2;
  const today = getTodayDateStr();

  const chronological = [...input.measurements].sort((a, b) =>
    a.date > b.date ? 1 : -1
  );
  const firstMeas = chronological[0];
  const prevMeas =
    chronological.length > 1 ? chronological[chronological.length - 2] : undefined;
  const latestMeas = chronological[chronological.length - 1];

  const currentW = latestMeas?.weightKg ?? input.profile.weightKg;
  const currentH = latestMeas?.heightCm ?? input.profile.heightCm;
  const hMeters = currentH / 100;
  const bmi = hMeters > 0 ? currentW / (hMeters * hMeters) : 0;
  const weightDelta =
    firstMeas && latestMeas && chronological.length > 1
      ? latestMeas.weightKg - firstMeas.weightKg
      : null;

  const waistPoints = chronological
    .filter((m) => typeof m.waistCm === 'number' && m.waistCm > 0)
    .map((m) => ({ date: m.date, value: m.waistCm! }));
  const waistDelta =
    waistPoints.length > 1
      ? waistPoints[waistPoints.length - 1].value - waistPoints[0].value
      : null;

  const weeklyDone = Object.values(input.weekSchedule).filter((d) => d.completed).length;
  const weeklyPlanned = Object.values(input.weekSchedule).filter(
    (d) => d.routineId !== null
  ).length;
  const totalWorkoutsRecorded = Math.max(input.workoutHistoryCount, weeklyDone);

  // Header Banner (Obsidian + electric lime rule)
  doc.setFillColor(12, 13, 15);
  doc.rect(0, 0, pageW, 33, 'F');
  doc.setFillColor(132, 204, 22);
  doc.rect(0, 33, pageW, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(241, 243, 245);
  doc.text('ForjaTreino', margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(163, 230, 53);
  doc.text('Relatório de Evolução e Treinos', margin, 19.5);

  const profileBits = [
    input.profile.name?.trim() || 'Atleta',
    `Gerado em ${formatFullDate(today)}`,
    `${OBJECTIVE_LABEL_MAP[input.profile.objective] ?? input.profile.objective}`,
    `${LEVEL_LABEL_MAP[input.profile.level] ?? input.profile.level}`,
    `${Math.round(currentH)} cm`,
  ];
  doc.setFontSize(8.2);
  doc.setTextColor(203, 213, 225);
  doc.text(profileBits.join('  ·  '), margin, 27);

  let y = 41;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 16) {
      doc.addPage();
      y = 16;
    }
  };

  const sectionTitle = (title: string, subtitle?: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(subtitle, pageW - margin, y, { align: 'right' });
    }
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(margin, y + 1.8, pageW - margin, y + 1.8);
    y += 6.5;
  };

  // KPI Cards Row (4 metrics)
  const kpiGap = 3.5;
  const kpiW = (contentW - kpiGap * 3) / 4;
  const kpis: { label: string; value: string; sub: string; accent: [number, number, number] }[] = [
    {
      label: 'Peso Atual',
      value: `${currentW.toFixed(1)} kg`,
      sub:
        weightDelta !== null
          ? `Var.: ${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg`
          : `${chronological.length} registro(s)`,
      accent: [77, 124, 15],
    },
    {
      label: 'IMC',
      value: bmi.toFixed(1),
      sub: getBmiClassification(bmi),
      accent: [30, 41, 59],
    },
    {
      label: 'Cintura',
      value: latestMeas?.waistCm ? `${latestMeas.waistCm.toFixed(1)} cm` : '-',
      sub:
        waistDelta !== null
          ? `Var.: ${waistDelta > 0 ? '+' : ''}${waistDelta.toFixed(1)} cm`
          : 'Sem comparação',
      accent: [194, 65, 12],
    },
    {
      label: 'Treinos',
      value: `${totalWorkoutsRecorded}`,
      sub: `Semana: ${weeklyDone}/${weeklyPlanned || 7} feitos`,
      accent: [77, 124, 15],
    },
  ];

  kpis.forEach((k, i) => {
    const kx = margin + i * (kpiW + kpiGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(kx, y, kpiW, 19, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, kx + 3.5, y + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(k.accent[0], k.accent[1], k.accent[2]);
    doc.text(k.value, kx + 3.5, y + 11.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(71, 85, 105);
    doc.text(k.sub, kx + 3.5, y + 16.2);
  });

  y += 26;

  // Section 1: Vector Charts (Weight & Waist)
  sectionTitle('1. Evolução de Peso e Cintura', `${chronological.length} avaliação(ões) física(s)`);
  const weightPoints = chronological.map((m) => ({ date: m.date, value: m.weightKg }));
  if (waistPoints.length > 0) {
    const chartGap = 4;
    const cw = (contentW - chartGap) / 2;
    drawVectorChart(doc, margin, y, cw, 46, 'Peso Corporal', 'kg', weightPoints, [101, 163, 13]);
    drawVectorChart(doc, margin + cw + chartGap, y, cw, 46, 'Cintura', 'cm', waistPoints, [234, 88, 12]);
  } else {
    drawVectorChart(doc, margin, y, contentW, 46, 'Peso Corporal', 'kg', weightPoints, [101, 163, 13]);
  }
  y += 53;

  // Section 2: Comparative Body Measurements Table
  const compareFields: { key: keyof BodyMeasurement; label: string; unit: string }[] = [
    { key: 'weightKg', label: 'Peso corporal', unit: 'kg' },
    { key: 'bodyFatPct', label: '% Gordura est.', unit: '%' },
    { key: 'waistCm', label: 'Cintura', unit: 'cm' },
    { key: 'abdomenCm', label: 'Abdômen', unit: 'cm' },
    { key: 'chestCm', label: 'Peitoral', unit: 'cm' },
    { key: 'rightArmCm', label: 'Braço direito', unit: 'cm' },
    { key: 'leftArmCm', label: 'Braço esquerdo', unit: 'cm' },
    { key: 'thighCm', label: 'Coxa', unit: 'cm' },
    { key: 'calfCm', label: 'Panturrilha', unit: 'cm' },
  ];

  const activeFields = compareFields.filter((f) =>
    chronological.some((m) => typeof m[f.key] === 'number' && (m[f.key] as number) > 0)
  );

  if (activeFields.length > 0) {
    sectionTitle('2. Resumo Comparativo de Medidas');

    const colX = [margin, margin + 56, margin + 88, margin + 120, margin + 152];
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 3.5, contentW, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(51, 65, 85);
    doc.text('Medida', colX[0] + 2, y + 0.8);
    doc.text('1º Registro', colX[1], y + 0.8);
    doc.text('Anterior', colX[2], y + 0.8);
    doc.text('Último', colX[3], y + 0.8);
    doc.text('Variação', colX[4], y + 0.8);
    y += 6.2;

    doc.setFontSize(8.2);
    activeFields.forEach((f, idx) => {
      ensureSpace(7);
      const firstValEntry = chronological.find(
        (m) => typeof m[f.key] === 'number' && (m[f.key] as number) > 0
      );
      const prevVal = prevMeas?.[f.key] as number | undefined;
      const lastValEntry = [...chronological]
        .reverse()
        .find((m) => typeof m[f.key] === 'number' && (m[f.key] as number) > 0);
      const vFirst = firstValEntry?.[f.key] as number | undefined;
      const vLast = lastValEntry?.[f.key] as number | undefined;
      const diff = vFirst !== undefined && vLast !== undefined ? vLast - vFirst : null;

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 3.8, contentW, 6, 'F');
      }
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text(f.label, colX[0] + 2, y);
      doc.text(vFirst !== undefined ? `${vFirst.toFixed(1)} ${f.unit}` : '-', colX[1], y);
      doc.text(prevVal !== undefined ? `${prevVal.toFixed(1)} ${f.unit}` : '-', colX[2], y);
      doc.setFont('helvetica', 'bold');
      doc.text(vLast !== undefined ? `${vLast.toFixed(1)} ${f.unit}` : '-', colX[3], y);
      if (diff !== null && firstValEntry !== lastValEntry) {
        if (diff < 0) doc.setTextColor(77, 124, 15);
        else if (diff > 0) doc.setTextColor(194, 65, 12);
        else doc.setTextColor(100, 116, 139);
        doc.text(`${diff > 0 ? '+' : ''}${diff.toFixed(1)} ${f.unit}`, colX[4], y);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        doc.text('-', colX[4], y);
      }
      y += 6;
    });
    y += 4;
  }

  // Section 3: Recent Physical Evaluations History
  if (chronological.length > 0) {
    const recentMeas = [...chronological].reverse().slice(0, 10);
    sectionTitle(
      '3. Histórico de Avaliações Físicas',
      chronological.length > 10 ? '10 mais recentes' : `${chronological.length} registro(s)`
    );
    const cols = [margin, margin + 26, margin + 48, margin + 68, margin + 90, margin + 114, margin + 138, margin + 162];
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 3.5, contentW, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(51, 65, 85);
    ['Data', 'Peso', '% Gord.', 'Cintura', 'Abdôm.', 'Peitoral', 'Braço D/E', 'Coxa'].forEach((h, i) => {
      doc.text(h, cols[i] + (i === 0 ? 2 : 0), y + 0.8);
    });
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);
    recentMeas.forEach((m, idx) => {
      ensureSpace(6.5);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 3.6, contentW, 5.6, 'F');
      }
      doc.setTextColor(30, 41, 59);
      const armTxt =
        m.rightArmCm || m.leftArmCm
          ? `${m.rightArmCm ?? '-'}/${m.leftArmCm ?? '-'}`
          : '-';
      doc.text(formatFullDate(m.date), cols[0] + 2, y);
      doc.text(`${m.weightKg.toFixed(1)} kg`, cols[1], y);
      doc.text(m.bodyFatPct ? `${m.bodyFatPct.toFixed(1)}%` : '-', cols[2], y);
      doc.text(m.waistCm ? `${m.waistCm.toFixed(1)}` : '-', cols[3], y);
      doc.text(m.abdomenCm ? `${m.abdomenCm.toFixed(1)}` : '-', cols[4], y);
      doc.text(m.chestCm ? `${m.chestCm.toFixed(1)}` : '-', cols[5], y);
      doc.text(armTxt, cols[6], y);
      doc.text(m.thighCm ? `${m.thighCm.toFixed(1)}` : '-', cols[7], y);
      y += 5.6;
    });
    y += 4.5;
  }

  // Section 4: Weekly Workout Schedule & Exercise History / PRs
  sectionTitle('4. Histórico de Treinos e Recordes Pessoais (PRs)');

  const routineMap = new Map(input.routines.map((r) => [r.id, r]));
  const exerciseMap = new Map(input.exercises.map((e) => [e.id, e]));

  // Compact 7-day strip
  const dayW = contentW / 7;
  ensureSpace(16);
  DAYS_INFO.forEach((d, idx) => {
    const dx = margin + idx * dayW;
    const ds = input.weekSchedule[d.key];
    const routine = ds?.routineId ? routineMap.get(ds.routineId) : null;
    const done = !!ds?.completed;
    doc.setFillColor(done ? 236 : 248, done ? 252 : 250, done ? 203 : 252);
    doc.setDrawColor(done ? 132 : 226, done ? 204 : 232, done ? 22 : 240);
    doc.roundedRect(dx + 0.5, y, dayW - 1, 13, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(done ? 63 : 71, done ? 98 : 85, done ? 18 : 105);
    doc.text(d.short.toUpperCase(), dx + dayW / 2, y + 4.3, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    const shortName = routine ? routine.name.slice(0, 12) : 'Descanso';
    doc.text(shortName, dx + dayW / 2, y + 8.1, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.0);
    doc.setTextColor(done ? 77 : 100, done ? 124 : 116, done ? 15 : 139);
    doc.text(done ? 'Concluído' : routine ? 'Pendente' : '-', dx + dayW / 2, y + 11.4, {
      align: 'center',
    });
  });
  y += 18;

  const historyList = Object.values(input.exerciseHistory)
    .filter((h) => h && (h.bestWeightKg > 0 || h.lastWeightKg > 0 || h.best1RM > 0))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.best1RM - a.best1RM))
    .slice(0, 20);

  if (historyList.length > 0) {
    const hCols = [margin, margin + 68, margin + 98, margin + 125, margin + 148, margin + 166];
    ensureSpace(12);
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 3.5, contentW, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(51, 65, 85);
    ['Exercício', 'Grupo', 'Última', 'PR (kg)', '1RM est.', 'Data'].forEach((hdr, i) => {
      doc.text(hdr, hCols[i] + (i === 0 ? 2 : 0), y + 0.8);
    });
    y += 6;

    doc.setFontSize(7.6);
    historyList.forEach((entry, idx) => {
      ensureSpace(6.2);
      const ex = exerciseMap.get(entry.exerciseId);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 3.5, contentW, 5.5, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text((ex?.name ?? entry.exerciseId).slice(0, 36), hCols[0] + 2, y);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text((ex?.muscleGroup ?? '-').slice(0, 14), hCols[1], y);
      doc.text(
        entry.lastWeightKg > 0
          ? `${entry.lastWeightKg} kg x ${entry.lastReps || '-'}`
          : '-',
        hCols[2],
        y
      );
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(77, 124, 15);
      doc.text(entry.bestWeightKg > 0 ? `${entry.bestWeightKg} kg` : '-', hCols[3], y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text(entry.best1RM > 0 ? `${entry.best1RM.toFixed(1)} kg` : '-', hCols[4], y);
      doc.setTextColor(100, 116, 139);
      doc.text(formatShortDate(entry.date), hCols[5], y);
      y += 5.5;
    });
    y += 4;
  } else {
    ensureSpace(10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Nenhuma carga registrada em exercícios ainda. Marque séries com carga na aba Treino do Dia.',
      margin,
      y
    );
    y += 8;
  }

  // Section 5: Recent Cardio Sessions (if any)
  if (input.cardioLogs.length > 0) {
    const recentCardio = [...input.cardioLogs]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 8);
    const totalCardioKcal = input.cardioLogs.reduce((acc, c) => acc + c.calories, 0);
    sectionTitle(
      '5. Histórico de Cardio',
      `${input.cardioLogs.length} sessão(ões) · ${totalCardioKcal} kcal totais`
    );

    const cCols = [margin, margin + 28, margin + 88, margin + 120, margin + 150];
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 3.5, contentW, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(51, 65, 85);
    ['Data', 'Modalidade', 'Duração', 'Intensidade', 'Gasto'].forEach((hdr, i) => {
      doc.text(hdr, cCols[i] + (i === 0 ? 2 : 0), y + 0.8);
    });
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    recentCardio.forEach((c, idx) => {
      ensureSpace(6);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 3.5, contentW, 5.5, 'F');
      }
      doc.setTextColor(30, 41, 59);
      doc.text(formatFullDate(c.date), cCols[0] + 2, y);
      doc.text(CARDIO_LABEL_MAP[c.type] ?? c.type, cCols[1], y);
      doc.text(`${c.durationMin} min`, cCols[2], y);
      doc.text(c.intensity.charAt(0).toUpperCase() + c.intensity.slice(1), cCols[3], y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(194, 65, 12);
      doc.text(`${c.calories} kcal`, cCols[4], y);
      doc.setFont('helvetica', 'normal');
      y += 5.5;
    });
    y += 4;
  }

  // Active Goals summary if present
  if (input.goals.length > 0) {
    sectionTitle('Metas Ativas', `${input.goals.length} meta(s)`);
    doc.setFontSize(8);
    input.goals.slice(0, 6).forEach((g) => {
      ensureSpace(6);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text(g.title.slice(0, 56), margin + 2, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Atual: ${g.currentValue} ${g.unit}  ·  Alvo: ${g.targetValue} ${g.unit}`,
        pageW - margin,
        y,
        { align: 'right' }
      );
      y += 5.5;
    });
  }

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, pageH - 11, pageW - margin, pageH - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'ForjaTreino · Relatório gerado localmente (100% offline)',
      margin,
      pageH - 6.5
    );
    doc.text(`Página ${p} de ${pageCount}`, pageW - margin, pageH - 6.5, {
      align: 'right',
    });
  }

  const filename = `forjatreino-relatorio-evolucao-${today}.pdf`;
  doc.save(filename);
  return filename;
}
