import * as React from 'react';
import { Save, Close } from '@mui/icons-material';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, useMediaQuery } from '@mui/material';

interface ModalProps {
  title: string;
  open: boolean;
  children: React.ReactNode;
  handleClose: () => void;
  handleSubmit?: () => void;
  submitting?: boolean;
  submitDisabled?: boolean;
  submitLabel?: string;
  closeLabel?: string;
  submitIcon?: React.ReactNode;
  maxWidth?: 'sm' | 'md';
}

const Modal: React.FC<ModalProps> = ({ title, open, children, handleClose, handleSubmit, submitting = false, submitDisabled = false, submitLabel = 'Salvar', closeLabel = 'Cancelar', submitIcon = <Save />, maxWidth }) => {
  const isMobile = useMediaQuery('(max-width:600px)');
  const titleId = React.useId();
  return (
    <Dialog
      open={open}
      aria-labelledby={titleId}
      onClose={(_, reason) => { if (!submitting && reason !== 'backdropClick') handleClose(); }}
      fullScreen={isMobile}
      maxWidth={maxWidth}
      fullWidth={Boolean(maxWidth)}
      PaperProps={{
        component: 'form',
        onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
          event.stopPropagation();
          event.preventDefault();
          handleSubmit?.();
        },
      }}
    >
      <DialogTitle id={titleId} sx={{ position: 'sticky', top: 0, bgcolor: 'background.paper', zIndex: 1, borderBottom: 1, borderColor: 'divider' }}>{title}</DialogTitle>
      <DialogContent sx={{ paddingTop: '20px!important' }}>{children}</DialogContent>
      <DialogActions sx={{ position: 'sticky', bottom: 0, bgcolor: 'background.paper', borderTop: 1, borderColor: 'divider', p: 2, pb: 'calc(16px + env(safe-area-inset-bottom))' }}>
        <Button type="button" startIcon={<Close />} onClick={handleClose} disabled={submitting}>{closeLabel}</Button>
        {handleSubmit && <Button startIcon={submitIcon} variant="contained" type="submit" disabled={submitting || submitDisabled}>{submitting ? 'Salvando…' : submitLabel}</Button>}
      </DialogActions>
    </Dialog>
  )
}

export default Modal;
