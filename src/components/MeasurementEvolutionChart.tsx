import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ExpandMore, VisibilityOffOutlined, VisibilityOutlined } from '@mui/icons-material';
import { Accordion, AccordionDetails, AccordionSummary, Box, ButtonBase, Paper, Stack, Tooltip, Typography } from '@mui/material';
import { measurementFields, type MeasurementField, type StudentMeasurement } from '../domain/studentMeasurements';
import { tokens } from '../theme';

type ChartProps = {
  history: StudentMeasurement[];
  hidden: MeasurementField[];
  onHiddenChange: (hidden: MeasurementField[]) => void;
};

const seriesStyles: Record<Exclude<MeasurementField, 'height_cm'>, { color: string; dash?: string }> = {
  weight_kg: { color: tokens.color.primary },
  chest_cm: { color: tokens.color.info, dash: '8 4' },
  waist_cm: { color: tokens.color.error, dash: '4 4' },
  abdomen_cm: { color: tokens.color.warning, dash: '12 5' },
  hips_cm: { color: '#007A75', dash: '8 4 1 4' },
  right_arm_cm: { color: tokens.color.success, dash: '3 4 8 4' },
  left_arm_cm: { color: '#86492D', dash: '4 4 4 7' },
  right_thigh_cm: { color: '#A82274', dash: '6 4 1 4 1 5' },
  left_thigh_cm: { color: '#3746A1', dash: '1 4 1 7' },
};

const dayMs = 86_400_000;
const axisDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC' });
const pointDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });
const valueFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const axisNumber = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

function makeSeries(history: StudentMeasurement[]) {
  // The API sends the newest record first, including ties within the same day.
  const ordered = [...history].reverse().sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  const dated = ordered.map((record) => ({ record, day: Date.parse(`${record.measured_on}T00:00:00Z`) }));
  return measurementFields.flatMap((field) => {
    if (field.key === 'height_cm') return [];
    const entries = dated.flatMap(({ record, day }) => {
      const value = record[field.key];
      return typeof value === 'number' && Number.isFinite(value) && value > 0 && Number.isFinite(day)
        ? [{ id: record.id, day, value }]
        : [];
    });
    return entries.length ? [{ ...field, ...seriesStyles[field.key], points: entries }] : [];
  });
}

type Series = ReturnType<typeof makeSeries>[number];

function measurementAxis(series: Series[]) {
  let smallest = Infinity;
  let largest = -Infinity;
  for (const { points } of series) {
    for (const { value } of points) {
      smallest = Math.min(smallest, value);
      largest = Math.max(largest, value);
    }
  }
  if (!Number.isFinite(smallest)) return undefined;

  const padding = smallest === largest ? Math.max(smallest * 0.025, 0.01) : 0;
  const lower = Math.max(0, smallest - padding);
  const upper = largest + padding;
  const interval = Math.max((upper - lower) / 4, 0.01);
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const multiple = [1, 2, 2.5, 4, 5, 10].find((candidate) => candidate >= interval / magnitude) ?? 10;
  const step = magnitude * multiple;
  const anchor = Math.min(step, 10);
  const start = Math.floor(lower / anchor) * anchor;
  const intervals = Math.ceil((upper - start) / step);
  const ticks = Array.from({ length: intervals + 1 }, (_, index) => Number((start + index * step).toFixed(3)));
  return { min: ticks[0], max: ticks[ticks.length - 1], ticks };
}

function EvolutionPlot({ series, visible = series }: { series: Series[]; visible?: Series[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const resize = () => setWidth(element.clientWidth || 320);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const axis = measurementAxis(visible);
  const height = width < 600 ? 198 : 260;
  if (!axis) return (
    <Box ref={ref} sx={{ minHeight: height, display: 'grid', placeItems: 'center', textAlign: 'center', px: 2, bgcolor: 'background.default', borderRadius: 1 }}>
      <Typography role="status" color="text.secondary">Todas as medidas estão ocultas. Use a legenda para reexibi-las.</Typography>
    </Box>
  );

  const { unit } = series[0];
  const description = unit === 'kg'
    ? 'Evolução do peso em quilos por data de medição.'
    : 'Evolução das medidas em centímetros por data de medição.';
  const start = Math.min(...series.map(({ points }) => points[0].day));
  const end = Math.max(...series.map(({ points }) => points[points.length - 1].day));
  const days = Math.round((end - start) / dayMs);
  const top = 32;
  const bottom = height - 36;
  const left = Math.max(42, ...axis.ticks.map((tick) => axisNumber.format(tick).length * 7 + 12));
  const right = width - 32;
  const x = (day: number) => days ? left + ((day - start) / (end - start)) * (right - left) : (left + right) / 2;
  const y = (value: number) => bottom - ((value - axis.min) / (axis.max - axis.min)) * (bottom - top);
  const intervals = Math.min(days, 5, Math.max(1, Math.floor((right - left) / 78)));
  const dates = intervals ? Array.from({ length: intervals + 1 }, (_, index) => (
    start + Math.round(index * days / intervals) * dayMs
  )) : [start];

  return (
    <Box ref={ref} sx={{ minWidth: 0 }}>
      <Box
        component="svg"
        role="img"
        aria-label={description}
        viewBox={`0 0 ${width} ${height}`}
        sx={{ display: 'block', width: '100%', color: 'text.secondary', fontVariantNumeric: 'tabular-nums', typography: 'body2' }}
      >
        <g data-testid={`measurement-axis-${unit}`} fill="currentColor" textAnchor="end">
          <text x={left - 8} y={15} fontWeight={700}>{unit}</text>
          <line x1={left} x2={left} y1={top} y2={bottom} stroke={tokens.color.line} />
          {axis.ticks.map((tick) => {
            const tickY = y(tick);
            return (
              <g key={tick}>
                <line x1={left} x2={right} y1={tickY} y2={tickY} stroke={tokens.color.line} />
                <text x={left - 8} y={tickY} dominantBaseline="middle">{axisNumber.format(tick)}</text>
              </g>
            );
          })}
        </g>
        {dates.map((day) => (
          <text key={day} x={x(day)} y={height - 10} textAnchor="middle" fill="currentColor">
            {axisDate.format(day)}
          </text>
        ))}
        {visible.map(({ key, label, color, dash, points }) => (
          <g key={key} data-testid={`measurement-series-${key}`}>
            {points.length > 1 && (
              <polyline
                points={points.map(({ day, value }) => `${x(day)},${y(value)}`).join(' ')}
                fill="none" stroke={color} strokeWidth={2.5} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round"
              />
            )}
            {points.map(({ id, day, value }) => (
              <circle key={id} cx={x(day)} cy={y(value)} r={points.length > 28 ? 2 : 3.5} fill={tokens.color.surface} stroke={color} strokeWidth={2}>
                <title>{`${label} • ${pointDate.format(day)} • ${valueFormat.format(value)} ${unit}`}</title>
              </circle>
            ))}
          </g>
        ))}
      </Box>
    </Box>
  );
}

function BodyMeasurementsChart({ series, hidden, onHiddenChange }: Omit<ChartProps, 'history'> & { series: Series[] }) {
  const title = useId();
  const visible = series.filter(({ key }) => !hidden.includes(key));

  return (
    <Paper component="section" aria-labelledby={title} sx={{ border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      <Box sx={{ p: { xs: 2, sm: 2.5 }, pb: { xs: 1.5, sm: 2 } }}>
        <Typography id={title} component="h3" variant="h5">Evolução das medidas</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
          Valores registrados por data de medição.
        </Typography>
        <EvolutionPlot series={series} visible={visible} />
      </Box>
      <Box sx={{ borderTop: 1, borderColor: 'divider', px: { xs: 2, sm: 2.5 }, pt: 1.5, pb: 1.25 }}>
        <Typography component="p" variant="body2" fontWeight={700}>Legenda</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(42%, 154px), 1fr))', columnGap: 0.5 }}>
          {series.map(({ key, label, unit, color, dash }) => {
            const isVisible = !hidden.includes(key);
            return (
              <Tooltip key={key} title={isVisible ? 'Ocultar medida' : 'Reexibir medida'} describeChild>
                <ButtonBase
                  type="button"
                  aria-label={`${label} (${unit})`}
                  aria-pressed={isVisible}
                  onClick={() => onHiddenChange(isVisible ? [...hidden, key] : hidden.filter((item) => item !== key))}
                  sx={{ minWidth: 0, minHeight: 44, gap: 0.75, px: 0.5, borderRadius: '8px', color: isVisible ? 'text.primary' : 'text.secondary', '&:hover': { bgcolor: 'action.hover' } }}
                >
                  <svg width="26" height="12" aria-hidden="true" style={{ flexShrink: 0, opacity: isVisible ? 1 : 0.45 }}>
                    <line x1="1.5" x2="24.5" y1="6" y2="6" stroke={color} strokeWidth="2.5" strokeDasharray={dash} strokeLinecap="round" />
                  </svg>
                  <Typography component="span" variant="body2" sx={{ flex: 1, textAlign: 'left', lineHeight: 1.15 }}>
                    {label} ({unit})
                  </Typography>
                  {isVisible ? <VisibilityOutlined fontSize="small" /> : <VisibilityOffOutlined fontSize="small" />}
                </ButtonBase>
              </Tooltip>
            );
          })}
        </Box>
      </Box>
    </Paper>
  );
}

export default function MeasurementEvolutionChart({ history, hidden, onHiddenChange }: ChartProps) {
  const weightId = useId();
  const series = useMemo(() => makeSeries(history), [history]);
  const body = series.filter(({ unit }) => unit === 'cm');
  const weight = series.filter(({ key }) => key === 'weight_kg');

  return (
    <Stack spacing={2} useFlexGap>
      {body.length > 0 && <BodyMeasurementsChart series={body} hidden={hidden} onHiddenChange={onHiddenChange} />}
      <Accordion
        disableGutters
        elevation={0}
        slotProps={{ transition: { unmountOnExit: true } }}
        sx={{ border: 1, borderColor: 'divider', '&::before': { display: 'none' } }}
      >
        <AccordionSummary
          id={weightId}
          aria-controls={`${weightId}-conteudo`}
          expandIcon={<ExpandMore />}
          sx={{ px: { xs: 2, sm: 2.5 }, minHeight: 56 }}
        >
          <Typography component="span" variant="h5">Evolução do peso</Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ px: { xs: 2, sm: 2.5 }, borderTop: 1, borderColor: 'divider' }}>
          {weight.length ? <EvolutionPlot series={weight} /> : (
            <Typography color="text.secondary">Nenhum peso registrado.</Typography>
          )}
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
}
