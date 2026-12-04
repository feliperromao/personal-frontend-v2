import { Component, type ReactNode } from 'react';
import { Box, Button, Container, Stack, Typography } from '@mui/material';

export default class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <Container component="main" maxWidth="sm" sx={{ minHeight: '100dvh', display: 'grid', alignItems: 'center', py: 4 }}>
        <Stack spacing={2} alignItems="flex-start">
          <Box role="alert">
            <Typography component="h1" variant="h5">
              Não foi possível abrir esta página
            </Typography>
          </Box>
          <Button variant="contained" onClick={() => window.location.reload()}>
            Recarregar página
          </Button>
        </Stack>
      </Container>
    );
  }
}
