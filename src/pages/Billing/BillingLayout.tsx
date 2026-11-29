import type { ReactNode } from 'react';
import { Box, Container, Stack, Typography } from '@mui/material';
import BrandMark from '../../components/BrandMark';

export const billingColumns = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
  alignItems: 'start',
  gap: { xs: 4, md: 7 },
};

interface BillingLayoutProps {
  title: string;
  description: string;
  action: ReactNode;
  children: ReactNode;
}

export default function BillingLayout({ title, description, action, children }: BillingLayoutProps) {
  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default' }}>
      <Box component="header" sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider', pt: 'env(safe-area-inset-top)' }}>
        <Container maxWidth="md">
          <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1} sx={{ minHeight: 68, py: 1 }}>
            <BrandMark />
            {action}
          </Stack>
        </Container>
      </Box>
      <Container component="main" maxWidth="md" sx={{ pt: { xs: 4, md: 7 }, pb: { xs: 5, md: 8 } }}>
        <Box sx={{ mb: { xs: 4, md: 5 }, pb: { xs: 3, md: 4 }, borderBottom: 1, borderColor: 'divider' }}>
          <Typography component="h1" variant="h2" sx={{ textWrap: 'balance' }}>{title}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, maxWidth: '65ch' }}>{description}</Typography>
        </Box>
        {children}
      </Container>
    </Box>
  );
}
