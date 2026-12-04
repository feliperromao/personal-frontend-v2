import type { Ref } from 'react';
import { Box, FormControl, FormControlLabel, FormHelperText, Radio, RadioGroup, Stack, Typography } from '@mui/material';
import { subscriptionResources } from '../../domain/subscriptionPlans';
import type { SubscriptionPlan } from '../../domain/types';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function planPrice(value: number) {
  return value === 0 ? 'Gratuito' : brl.format(value);
}

export function planLimits(plan: SubscriptionPlan) {
  return subscriptionResources.map(({ limit, unlimited, label, singular }) => {
    const plural = label.toLowerCase();
    const count = plan[limit];
    return plan[unlimited] ? `${plural} ilimitados` : `${count} ${count === 1 ? singular : plural}`;
  }).join(' · ');
}

interface PlanOptionsProps {
  plans: SubscriptionPlan[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
  activePlanId?: string | null;
  labelledBy: string;
  inputRef?: Ref<HTMLInputElement>;
}

export default function PlanOptions({ plans, value, onChange, disabled, error, activePlanId, labelledBy, inputRef }: PlanOptionsProps) {
  return (
    <FormControl fullWidth error={Boolean(error)} disabled={disabled}>
      <RadioGroup aria-labelledby={labelledBy} aria-describedby={error ? 'plan-options-error' : undefined} value={value} onChange={(_, next) => onChange(next)}>
        <Stack spacing={1}>
          {plans.map((plan, index) => (
            <FormControlLabel
              key={plan.id}
              value={plan.id}
              control={<Radio inputRef={index === 0 ? inputRef : undefined} />}
              sx={{
                m: 0, p: { xs: 0.75, sm: 1 }, pr: { xs: 1.5, sm: 2 }, gap: 0.5,
                border: 1, borderColor: value === plan.id ? 'primary.main' : 'divider',
                borderRadius: 1, bgcolor: 'background.paper', alignItems: 'center',
                '& .MuiFormControlLabel-label': { flex: 1, minWidth: 0 },
                '&:has(:focus-visible)': { outline: '2px solid', outlineColor: 'info.main', outlineOffset: 2 },
                '&:not(.Mui-disabled):hover': { borderColor: 'primary.main' },
              }}
              label={(
                <Box component="span" sx={{ display: 'block', py: 0.5 }}>
                  <Stack component="span" direction="row" flexWrap="wrap" justifyContent="space-between" gap={0.5}>
                    <Typography component="span" variant="h5" sx={{ overflowWrap: 'anywhere' }}>{plan.name}</Typography>
                    {(plan.price_brl > 0 || !/^gratuito$/i.test(plan.name.trim())) && (
                      <Typography component="span" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{planPrice(plan.price_brl)}</Typography>
                    )}
                  </Stack>
                  <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>
                    {plan.id === activePlanId ? `Plano atual · ${planLimits(plan)}` : planLimits(plan)}
                  </Typography>
                </Box>
              )}
            />
          ))}
        </Stack>
      </RadioGroup>
      {error && <FormHelperText id="plan-options-error">{error}</FormHelperText>}
    </FormControl>
  );
}
