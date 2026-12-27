import { GlobalStyles } from '@mui/material';
import { enqueueSnackbar, SnackbarProvider } from 'notistack';

export enum SNACKBAR_TYPES {
  error = "error",
  default = "default",
  success = "success",
  warning = "warning",
  info = "info",
}

export const handleOpenNotification = (message: string, variant: SNACKBAR_TYPES | undefined) => {
  if (variant) {
    enqueueSnackbar(message, { variant: variant });
    return
  }
  enqueueSnackbar(message);
};

export default function MySnackbar() {
  return (
    <>
      <GlobalStyles styles={(theme) => ({
        [theme.breakpoints.down('md')]: {
          '.app-mobile-snackbar.app-mobile-snackbar': {
            bottom: 'calc(var(--app-safe-bottom) + 8px)',
          },
        },
      })} />
      <SnackbarProvider
        autoHideDuration={3000}
        maxSnack={3}
        classes={{ containerAnchorOriginBottomLeft: 'app-mobile-snackbar' }}
      />
    </>
  );
}
